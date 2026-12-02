# 外部データ・権利表示

確認日: 2026-12-02。利用料金が発生するAPI・素材サービスは使用していません。

## 日本列島の海岸線

- データ: Natural Earth, 1:10m Admin 0 – Countries (`ne_10m_admin_0_countries`) の `ADMIN=Japan`。
- 配布元: <https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/>
- 入力GeoJSON: <https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson>
- 権利条件: Public Domain。<https://www.naturalearthdata.com/about/terms-of-use/>
- 帰属: Made with Natural Earth。帰属は義務ではありませんが、Momoでは出典を表示します。
- 加工: 日本を抽出し、Three.js描画向けに変換。離島を含む入力ポリゴンを保持します。国境・行政境界を確定する資料ではありません。
- 制限: 地形の高さ、山脈、河川、湖、植生はゲーム向けの手作業による概略表現です。国土地理院の実測DEMを用いた標高再現ではありません。国土地理院地図の画像・タイルは使用していません。

## ユネスコ世界遺産

- 一次資料: UNESCO World Heritage Centre, Japan。<https://whc.unesco.org/en/statesparties/jp>
- データ内の `sourceUrl` は各登録物件の公式ページです。
- 取得時の登録件数: 27件（文化遺産22件、自然遺産5件、複合遺産0件）。2026年登録の Ancient Capitals of Asuka and Fujiwara を含みます。
- 利用内容: 登録物件名・登録年・分類・識別番号などの事実情報を確認し、日本語の短い説明を独自に作成。日本語表示名は本アプリのラベルであり、正式名称の翻訳・省略を含みます。
- UNESCOの写真、地図、ロゴ、エンブレム、長文解説は使用していません。UNESCOサイト全体にPublic Domain等のライセンスを主張するものではありません。公式サイトの利用条件: <https://www.unesco.org/en/terms-use>
- 代表座標は見学・展望地点の概略位置です。登録区域、緩衝地帯、全構成資産の形状ではありません。複数地域・複数国にまたがる登録物件も、登録物件単位で1件と集計します。
- 登録物件の全一覧と分類確認方法は [HERITAGE.md](./HERITAGE.md) を参照してください。

## 都市・交通・一般ランドマーク

- 地点座標は都市中心部・施設周辺の概略位置を独自に整理したものです。
- 交通網は実際の都市・港・空港間の関係を参考にした移動プレビューです。経由地・線形・所要時間をゲーム向けに簡略化しており、実路線の運行案内ではありません。`simplified` フラグと画面内の注記で区別します。
- 登山・航海・避難・実際の旅行経路の判断には利用できません。自然保護区域・宗教施設の立入制限を変更するものではありません。
- 将来の物件候補の産業カテゴリは地域の特徴を表すラベルであり、実在企業の提携・収益・権利を示しません。

## 3Dモデル・UI

- 建築、自然、交通、都市のミニチュアモデルは、Three.jsの基本形状からMomo用に独自制作した象徴的な模型です。写真測量モデル・他社ゲーム素材・購入アセットは使用していません。
- 実際の建築の細部、内部構造、現況、縮尺を保証しません。寺社・教会・遺跡・慰霊施設には歴史・宗教・追悼の意味を尊重した説明を付けます。
- 桃太郎電鉄のデータ、画像、UI、キャラクター、3Dモデル、音源は流用していません。

## ソフトウェア

TypeScript、Vite、Three.jsとその依存パッケージはnpmから取得します。各パッケージの正確なバージョンは `package-lock.json`、個別のライセンスは配布パッケージ内のLICENSEを参照してください。外部サービスの課金契約は追加していません。
