"""Build the local classifier from the two upstream ONNX graphs.
Requires onnx, onnxruntime, numpy and tokenizers. See README for the pinned inputs.
"""
from onnx.utils import extract_model
from zipfile import ZipFile,ZIP_DEFLATED
extract_model('model_quantized.onnx','vision.onnx',['pixel_values'],['image_embeds'])
extract_model('model.onnx','text.onnx',['input_ids','attention_mask'],['text_embeds'])
from tokenizers import Tokenizer
import onnxruntime as ort,numpy as n,json,base64
opt=ort.SessionOptions();opt.intra_op_num_threads=2
t=ort.InferenceSession('text.onnx',opt,providers=['CPUExecutionProvider'])
token=Tokenizer.from_file('tokenizer.json')
def vec(p):
 a=token.encode(p).ids
 return t.run(None,{'input_ids':n.array([a],dtype=n.int64),'attention_mask':n.ones((1,len(a)),dtype=n.int64)})[0][0]
def unit(v):return v/n.linalg.norm(v)
def prompts(name):
 labels=json.load(open(name+'.json'));labels=[(c,title,unit(n.mean([unit(vec(p)) for p in phrases],0))) for c,title,*phrases in labels]
 json.dump([[c,s,base64.b64encode(n.round(w*127/n.max(n.abs(w))).clip(-127,127).astype(n.int8)).decode()] for c,s,w in labels],open(name+'.vectors.json','w'),ensure_ascii=False)
 return labels
prompts('labelmap')
prompts('motifs')
with ZipFile('ai-model.zip','w',ZIP_DEFLATED) as archive:
 for filename in ('vision.onnx','labelmap.vectors.json','motifs.vectors.json','license.txt','labelmap.json','motifs.json'):
  archive.write(filename)
