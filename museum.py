"""Import CC0 collection metadata. Input files are the two museums' original CSV exports."""
import csv,json,sys,re,zipfile,collections,random
csv.field_size_limit(2000000)
def read(path):
 with open(path,encoding='utf-8-sig') as f: yield from csv.DictReader(f)
countries=dict(x.split('=') for x in 'French=Франция|France=Франция|American=США|United States=США|British=Великобритания|United Kingdom=Великобритания|English=Англия|England=Англия|Austrian=Австрия|Austrian or German=Австрия или Германия|Roman=Древний Рим|Greek=Древняя Греция|Greece=Греция|Italian=Италия|Italy=Италия|Swiss=Швейцария|Geneva=Швейцария|German=Германия|Netherlandish=Нидерланды|Dutch=Нидерланды|Spain=Испания|Spanish=Испания|China=Китай|Chinese=Китай|Japan=Япония|Japanese=Япония|Iran=Иран|India=Индия|Korea=Корея|Korean=Корея|Sasanian=Сасанидская держава|Byzantine=Византия|Denmark=Дания|Danish=Дания|Russian=Россия|Russia=Россия|Egypt=Египет|Egyptian=Египет|European=Европа|Belgian=Бельгия|Ottoman=Османская империя|Parthian=Парфия'.split('|'))
def where(x):
 key=x.split(',')[0].split(' (')[0].strip()
 return countries.get(key,key[:60])
def year(x):
 return re.sub(r'(\d+)(st|nd|th|rd) century',r'\1 век',x).replace('ca. ','ок. ').replace('c. ','ок. ').replace('BCE','до н. э.').replace(' CE',' н. э.').replace('probably','вероятно').replace('late ','конец ').replace('early ','начало ')
def clean(v):return ' '.join(v.split())
def mat(x):
 return next((b for a,b in [('gold','Золото'),('silver','Серебро'),('bronze','Бронза'),('copper','Медь'),('porcelain','Фарфор'),('steel','Сталь'),('brass','Латунь'),('glass','Стекло'),('ceramic','Керамика'),('wood','Дерево'),('terracotta','Терракота'),('enamel','Эмаль'),('lead','Свинец'),('ivory','Слоновая кость'),('tin','Олово'),('iron','Железо'),('stoneware','Каменная керамика')] if re.search(r'\b'+a+r'\b',x.lower())), '')
def unit(x):
 return next((b for a,b in [('tetradrachm','Тетрадрахма'),('drachm','Драхма'),('denarius','Денарий'),('solidus','Солид'),('stater','Статер'),('thaler','Талер'),('aureus','Ауреус'),('sestertius','Сестерций'),('obol','Обол'),('sovereign','Соверен'),('dinar','Динар'),('guinea','Гинея'),('penny','Пенни'),('dirham','Дирхам')] if re.search(r'\b'+a+r'\b',x.lower())), '')
groups={'coin':1,'denarius':1,'tetradrachm':1,'coin (thaler)':1,'crown coin':1,'watch':4,'pair-case watch':4,'repeating watch':4,'clock-watch':4,'pocket watch':4,'medal':6,'portrait medal':6,'medal and button':6,'token':8,'badge':9,"pilgrim's badge":9,'pin; badge':9,'rank badge':9,'vase':10,'teapot':10,'vase with cover':10,'teapot with cover':10,'camera':11}
out=[];seen=set()
for r in read(sys.argv[1]):
 obj=r['Object Name'].lower()
 cat=5 if 'baseball card' in obj else groups.get(obj)
 if not cat:continue
 num=r['Object ID'];name=clean(r['Title']);date=year(r['Object Date']);a,b=r['Object Begin Date'],r['Object End Date']
 if not name or not date or not a or not b or num in seen or int(a)>int(b):continue
 seen.add(num)
 maker=r['Artist Display Name'].split('|')[0].strip()
 if maker.lower() in ['unknown','anonymous','unidentified']:maker=''
 raw=r['Medium'];material=mat(raw)
 place=where(r['Country'] or r['Culture'])
 if not place and r['Department']=='American Decorative Arts':place='США'
 tag=unit(name) if cat==1 else maker if cat in (4,5,6,8,10,11) else ''
 kind={1:tag or 'Монета',4:'Карманные' if 'pocket' in name.lower() else 'С репетиром' if 'repeat' in obj+name.lower() else 'Часы',5:'Бейсбол',6:'Медаль',8:'Жетон',9:'Ранговый знак' if obj=='rank badge' else 'Паломнический знак' if 'pilgrim' in obj else 'Значок',10:'Чайник' if 'teapot' in obj else 'Ваза',11:'Фотоаппарат'}[cat]
 if cat==5:
  series=re.search(r'\b([TNECD]\d{2,4}[a-z]?)\b',name)
  if series:kind=series[1]
 short=name.split(', from the')[0].strip()[:85]
 if short.lower() in ('vase','teapot','coin','watch','medal','token','badge','pocket watch','pin','camera','baseball card','rank badge','vase with cover','teapot with cover'):
  short=kind+' · '+(maker or place or r['Object Number'])
 elif cat==4 and maker:short=maker+' · '+kind
 terms=(' '.join([name,r['Culture'],maker,raw[:170],r['Tags'][:100]])).strip()
 out.append(['met'+num,cat,short,place,date,int(a),int(b),material,tag[:85],kind,r['Object Number'],terms[:430],clean(r['Dimensions'])[:130]])
rng=random.Random(421)
rng.shuffle(out)
cma=[]
for r in read(sys.argv[2]):
 if r['share_license_status']!='CC0' or not r['image_web'].startswith('https://openaccess-cdn.clevelandart.org/') or not r['creation_date_earliest'] or not r['creation_date_latest']:continue
 typ=r['type'];name=r['title'].strip()
 cat=1 if typ=='Coins' else 6 if re.match('^(?:Portrait )?Medal\\b',name) and typ=='Metalwork' else 4 if name=='Watch' and typ=='Jewelry' else 10 if typ in ('Ceramic','Glass','Silver') and re.match(r'^(?:Vase|Teapot|Cup and Saucer|Ewer|Bowl|Covered Jar)\b',name) else 0
 if not cat or '(reverse)' in name and '(obverse)' not in name:continue
 kind=unit(name) or ('Монета' if cat==1 else 'Медаль' if cat==6 else 'Часы' if cat==4 else {'Vase':'Ваза','Ewer':'Кувшин','Teapot':'Чайник','Bowl':'Чаша','Covered':'Банка','Cup':'Чашка'}.get(name.split()[0],'Керамика'))
 if cat==10 and len([x for x in cma if x[1]==10])>=130:continue
 cma.append(['cma'+r['id'],cat,name.split(' (obverse)')[0][:83],where(r['culture']),year(r['creation_date']),int(r['creation_date_earliest']),int(r['creation_date_latest']),mat(r['technique']),unit(name) if cat==1 else '',kind,r['accession_number'],clean(name+' · '+r['technique']+' · '+r['culture'])[:380],'',r['image_web']])
rng.shuffle(cma)
data=cma+out
print(len(data),len(cma),collections.Counter(i[1] for i in data))
with zipfile.ZipFile('museum.zip','w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as f:f.writestr('museum.json',json.dumps(data,ensure_ascii=False,separators=(',',':')))
