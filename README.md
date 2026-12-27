# Collecteka

[**Продакшн**](https://mr-coins.github.io/Collecteka/) · [**Тестовая версия**](https://mr-coins.github.io/Collecteka/dev/) · [Изменения](https://github.com/mr-coins/Collecteka/compare/main...dev) · [Сборки](https://github.com/mr-coins/Collecteka/actions/workflows/pages.yml)

Версия и коммит указаны в настройках и в `version.json` каждой сборки. Публикация из `dev` сохраняет продакшн на исходниках `main`. Обсуждения, сессии и коллекции разделены по каналам. Обе страницы используют один origin, поэтому сюда попадает только проверенный код. [Порядок выпуска](AGENTS.md).

**[Открыть Collecteka](https://mr-coins.github.io/Collecteka/)** · [Сразу к камере](https://mr-coins.github.io/Collecteka/?scan=photo) · [Обсуждения](https://mr-coins.github.io/Collecteka/?view=community) · [Профиль](https://mr-coins.github.io/Collecteka/?view=profile)

Поиск, сканирование и чтение доступны без регистрации. Фото хранятся в браузере. В профиле можно подключить облачную копию записей, коллекций и закладок и войти на другом устройстве по одноразовому коду. В сообщениях можно использовать псевдоним. Примеры обсуждений отмечены и исключены из статистики.

## Распознавание · 0.3.0-dev.5

[Попробовать на открытом снимке без камеры](https://mr-coins.github.io/Collecteka/dev/?sample=m&v=0.3.0-dev.5). Это контрольный пример известной фотографии. Он проходит обычный анализ и не доказывает точность на новых фотографиях. Сохранённые в этой версии снимки сравниваются при повторном сканировании. Признаки личных фото остаются на устройстве и удаляются из сетевой копии вместе с самими фото.

1. Загрузите фото, серию или короткое видео одного предмета и нажмите **Спросить ИИ**. Начальная загрузка модели и среды выполнения занимает около 20 МБ. Для чтения надписей по необходимости загружаются ещё примерно 12 МБ. На главной странице эти файлы не нужны.
2. В браузере выделяется предмет, проверяются контуры и локальная коллекция. Нейросеть анализирует до восьми кадров. Надписи читаются на первых двух при отсутствии близкого совпадения. Результат появляется здесь же. Снимки не отправляются внешней модели. Поиск в Википедии выполняется только по действию пользователя и передаёт текст запроса.
3. Модель предлагает тип предмета и сравнивает его с открытыми образцами. Сходство не измеряет вероятность подлинности. Для выпуска нужны дополнительные признаки. Возможные аналоги и подробности проверки можно развернуть. При слабых доказательствах цены других предметов не переносятся на находку.
4. **Спросить сообщество** открывает черновик. Автор может уточнить текст, выбрать один публичный кадр и включить отображение инкогнито. При возврате к результату текст сохраняется до закрытия окна. Начальные настройки скрывают имя и исключают фото. При повторном открытии черновика нужно заново выбрать фото. Публикация требует отдельного подтверждения. Проверяемые находки отделены от каталога.

### Локальная модель

Используется [TinyCLIP, ONNX](https://huggingface.co/onnx-community/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX/tree/9463a9c508a344c837ffefe9d724f3827bf2dc79) и ONNX Runtime Web 1.22.0. Модель и словари внутри `ai-model.zip`, лицензия MIT в `license.txt`. Для повторной подготовки извлеките из архива `labelmap.json`, `motifs.json`, `license.txt`. Положите рядом `tokenizer.json`, `onnx/model.onnx` и `onnx/model_quantized.onnx` из указанной ревизии без подкаталогов. Запустите `python prepare-ai.py` с пакетами onnx, onnxruntime, numpy и tokenizers. При смене весов обновите имена кэшируемых ресурсов, длины файлов и версию индекса.

The dev API runs independently at https://collecteka-dev-api.chaossliders.chatgpt.site . Apply migration 0001 before promoting. CI runs `npm run references` after the dev Pages build, indexing eligible CC0 records from Cleveland, prioritising coins, with a time cap, retry on subsequent builds and reuse of validated public comparison bits. Verify the live counts in [dev/version.json](https://mr-coins.github.io/Collecteka/dev/version.json). Private images do not feed the build.

## GitHub Pages

[Launch Collecteka](https://mr-coins.github.io/Collecteka/). The app works without a ChatGPT account. Photo analysis runs locally. A separate [community API](https://collecteka-community.chaossliders.chatgpt.site/) serves shared comments and optional private metadata sync. A new synchronized profile starts with a copy of local metadata. Guest photos stay on their original device. A link code grants access to a second browser for one use within five minutes. Sessions expire in 90 days. Before signing out, connect another device and export your records. Profile fields may be left blank. Sources and posts are public. Subscriptions and display choices are browser-local. The feed shows up to 250 recent posts. Listings are requests and swaps only. Prices show past sales in their original currency.

The API source, migration, dependency lock and regression tests are included in [community-api.zip](community-api.zip). For self-hosting, configure the trusted web origin in worker/index.js, the server address in cloud.js, a D1 binding named DB and apply the SQL migration. The optional Google Identity Services button is rendered only after setting GOOGLE_CLIENT_ID on the server. Register a Web application under [Google Auth Platform](https://console.cloud.google.com/auth/clients) and add the authorized JavaScript origin `https://mr-coins.github.io` for this deployment. No client secret is needed. The API validates the Google signature, audience, expiration and issuer before creating a session. No paid services or API keys are required for device pairing.

### Museum data

15,173 selected catalogue records from [The Met](https://github.com/metmuseum/openaccess) and [Cleveland Museum of Art](https://github.com/ClevelandMuseumArt/openaccess) are bundled in museum.zip. Rebuild with `python museum.py MetObjects.csv data.csv` using the original open access files. The import excludes inverted date intervals. Catalogue labels can include untranslated original titles, maker attributions and approximate production ranges. Each record points to its museum page. Cleveland images are loaded from the museum CDN when available. A record without an image displays its inventory number. Reference types are distinct from personal specimens. The museum import does not imply sale prices.

Run `npm ci`, `npm test` and `COLLECTEKA_CHANNEL=dev npm run build:pages` to produce and check the public build. Main branch deployments publish only `dist/` at `/Collecteka/`.

Collecteka helps collectors identify and catalogue objects from photos and video, check historical sales and discuss evidence. The interface is in Russian. The web app covers coins, banknotes, stamps, watches, trading cards, medals, orders, tokens, pins, antiques and other objects.

## Run the web app locally

Install Node.js 22.13 or newer. Use an up-to-date Node.js 24 release if available.

```sh
npm ci
npm test
npm run dev
```

Open the 127.0.0.1 link printed by Vite. The development adapter is single-user and bound to loopback. It stores private SQLite data and media under ~/.collecteka-local outside the checkout. Anyone who can use this local server shares that profile. Keep it on your own computer. No paid API keys, domain, or subscription are required.

Use `npm run build` to generate browser files. The output still needs an API for accounts and discussions. In the hosted app the server supplies the account identity. To integrate another host, pass only the server-verified principal, a D1-compatible database initialized with schema.sql, and a private bucket to the service function. Never accept a caller-specified identity. Keep collections, account exports and media out of version control.

## Features

- Camera or file selection, up to eight files for the same object. Choose which files to include. Supported devices expose autofocus, exposure, zoom or flashlight controls. For video, analysis uses sampled stills. At most eight processed images are retained per item.
- Local comparison of image features with catalogue references, with local English and Russian Tesseract models. Search also accepts Russian descriptions, dates and aliases. The pilot photo set is based on the initial reference set, 19 public reference photographs and 11 linked sale records. No private reference photographs ship with this checkout.
- A match is a research lead. There is no validated accuracy percentage, appraisal or authentication service. Photographic comparisons are sensitive to angle, lighting, framing and condition. Check the details and original sources before choosing a candidate.
- Separate personal specimens, collections, shared tags, bookmarks, optional profiles, manual estimates and price history. Refresh compares against the latest curated market file supplied with the app. It does not crawl live auctions. Mixed currencies remain separate.
- Conversations, anonymous thread aliases, replies, citations, weighted votes and flags. Comments are shared with readers of that deployment. Local builds have their own discussions. Incognito hides the public identity but the server retains the account link. No commerce, seller verification, payments or automatic verdicts are enabled.

## Sources and assets

Each catalogue record contains its reference link, image credit where applicable, and the date, amount, currency, description and link for each sale. The watch and antique examples include works from The Metropolitan Museum of Art. Other records link to Wikimedia Commons, auction houses or reference works. For comparable prices, check condition, variants and fees on the original page.

The Vite configuration expands assets.zip into a generated public folder. The bundle includes WebP derivatives of public reference photos, an illustrative generated cover that is excluded from matching, icons, local OCR resources and fonts. Credit is provided in catalog.json and in the interface. Photos marked [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) retain those terms. Other image credits include CC0 and public-domain notices. Font and OCR license notices are bundled with the files. Source code licensing is pending a maintainer decision.

## Python moderation reference

The Python module explores additional curation and moderation rules. The live web service implements a subset. Independent claim review, moderator actions and appeals below belong to the Python prototype.

### Run the reference tests

```sh
python -m unittest -v
```

```python
from community import Community

board = Community(moderators={"curator1", "curator2"})
topic = board.thread("lot:vienna-1898", "austrian-medals", seller="seller")
question = board.post("guest1", topic, "Is this Hauser 5215?", incognito=True)
answer = board.post(
    "guest2", topic, "Check the reverse for the shooter and target.",
    name="Collector", parent=question, source="https://www.dorotheum.com/en/l/9489428/"
)
board.vote("guest1", answer, 1)
print(board.public(topic))
board.close()
```

Use a private database path such as `Community("board.sqlite")` to persist data. The default database lives in memory.

## Rules for the first implementation

- Anyone with a server-issued guest or account identity can start, reply, vote or report from the first visit. Reading needs no identity. Reputation never unlocks posting.
- One thread can represent any item, auction lot, set, catalog entry, research question or other subject. The trusted application binds its ID to a subject area and optional seller.
- Incognito is a public presentation choice. It produces a random alias per participant and thread. The same account remains responsible for its actions. The public response excludes private author IDs, individual votes and moderation records.
- A helpful vote nominates a person in a subject area. Only the newest nomination per directed pair counts toward private support. A recent reciprocal nomination reduces that edge to one quarter. Influence halves every 180 days. These are tunable pilot rules.
- Vote weight starts at 1 and rises by 0.1 per unit of support up to 1.5. Ranking excludes nominations in the discussion being scored. Helpful and unhelpful votes affect the comment. Unhelpful votes never suspend an account. The seller's votes on their own lot do not count.
- A source is a lead. Independent curators review a single claim per post. Two current supporting reviews with distinct source IDs and URLs mark it corroborated. The same original work must share one ID across mirrors. A contradictory review marks the claim disputed. A reviewer can supersede or withdraw their own finding. This status cannot certify authenticity or set a price.
- Reports are deduplicated and queued. A moderator records a reason to dismiss, hide or temporarily pause posting for 1–168 hours. Sellers, authors and reporters cannot judge their own cases. An affected user can see their decisions and appeal during a pause. A different uninvolved moderator may reverse the decision. Reading and collection access remain available.

## Integration boundaries

Keep this module and its database on the server. Supply canonical IDs from verified sessions and roles from trusted configuration. Never let a browser submit actor IDs, seller privileges, curator identities or a database path. Use only `public` for public discussion responses. Scope `notices` and `reputation` to the session owner. Render text as plain text, visibly distinguish system aliases and open external references with appropriate care.

Incognito does not conceal authors from the server or remove identifying details from their own text. Source matching depends on human review. No automatic identity verification, production authentication or protection against coordinated fake accounts is included. Before public access add session handling, abuse controls, privacy and retention rules, safe media handling, moderation staffing and review of the pilot thresholds.

## For contributors

The module is independent of the rest of the application. Propose changes to the rules with a reproducible test that shows the effect on new users, legitimate disagreements and abuse. Use synthetic data. Do not publish private collections or database files.
