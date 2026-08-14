# RouteLoop

出発地点から指定距離（または時間）で戻ってくる周回ルート（ランニング/サイクリング）を自動生成するWebアプリケーション。

<img width="2930" height="1594" alt="image" src="https://github.com/user-attachments/assets/f6c21175-d2bc-4fb4-9a64-5dc5688e0f05" />

## 機能

- **ルート自動生成**: 出発地点に戻る周回ルートを一度に10本生成し、切り替えて比較可能
- **出発地点設定**: 地図クリック、住所検索、現在地取得の3通り
- **目標設定**: 距離指定（km）または時間指定（分）を切り替え可能
- **アクティビティ選択**: ランニング / サイクリング
- **ペース・速度設定**: ランニングペース（min/km）やサイクリング速度（km/h）をカスタマイズ
- **疲労度設定**: 5段階の疲労度レベルで所要時間にバッファを加算（+25%〜+100%）
- **景観傾向**: 川沿い、公園、市街地、住宅地、おまかせ（ランダム）
- **ルート単純化**: 生成ルートのウェイポイントを削減して見やすく整理
- **エクスポート**: Google Mapsリンク、GPXファイル、PNG画像として出力
- **ルート保存**: ログインユーザーはルートを保存・管理可能
- **何度でも再生成**: 気に入るルートが見つかるまで何度でも生成可能

## 技術スタック

| カテゴリ | 技術 |
|---------|------|
| フレームワーク | Next.js 16 (App Router) |
| 言語 | TypeScript |
| スタイリング | Tailwind CSS |
| 地図 | Leaflet + React-Leaflet |
| 認証 | Clerk |
| データベース | Turso (libSQL) |
| ORM | Drizzle ORM |
| ルーティングAPI | OSRM (Open Source Routing Machine) |
| ジオコーディング | Nominatim |
| POIデータ | Overpass API |

## セットアップ

### 1. 依存パッケージのインストール

```bash
npm install
```

### 2. 環境変数の設定

`.env.local.example` を `.env.local` にコピーし、各値を設定:

```bash
cp .env.local.example .env.local
```

```env
# Turso Database
TURSO_DATABASE_URL="libsql://your-database.turso.io"
TURSO_AUTH_TOKEN="your-auth-token"

# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_CLERK_SIGN_IN_URL="/sign-in"
NEXT_PUBLIC_CLERK_SIGN_UP_URL="/sign-up"
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL="/"
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL="/"

# App Config
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### 3. Tursoデータベースの作成

```bash
# Turso CLIのインストール
curl -sSfL https://get.tur.so/install.sh | bash

# ログイン
turso auth login

# データベース作成
turso db create routeloop-db --location aws-ap-northeast-1

# 接続情報の確認
turso db show routeloop-db

# トークン生成
turso db tokens create routeloop-db
```

### 4. データベーススキーマの適用

```bash
npm run db:push
```

### 5. 開発サーバーの起動

```bash
npm run dev
```

[http://localhost:3000](http://localhost:3000) でアプリにアクセス。

## コマンド

| コマンド | 説明 |
|---------|------|
| `npm run dev` | 開発サーバー起動 |
| `npm run build` | プロダクションビルド |
| `npm run start` | プロダクションサーバー起動 |
| `npm run lint` | ESLintによるコードチェック |
| `npm run db:generate` | マイグレーションファイル生成 |
| `npm run db:push` | スキーマをデータベースに適用 |
| `npm run db:studio` | Drizzle Studio起動 |

## ディレクトリ構成

```
routeloop/
├── app/
│   ├── (auth)/                 # 認証ページ
│   │   ├── sign-in/
│   │   └── sign-up/
│   ├── api/routes/             # API エンドポイント
│   │   ├── save/               # ルート保存
│   │   ├── list/               # ルート一覧取得
│   │   ├── [id]/               # ルート詳細・削除・更新
│   │   └── public/             # 公開ルート取得
│   ├── saved/                  # 保存済みルート一覧ページ
│   ├── layout.tsx
│   ├── page.tsx                # メインページ
│   └── globals.css
├── components/
│   ├── Map/                    # 地図コンポーネント
│   │   ├── MapContainer.tsx
│   │   ├── RouteLayer.tsx
│   │   ├── MarkerLayer.tsx
│   │   └── RouteOverlay.tsx    # ルート情報オーバーレイ
│   ├── Controls/               # 入力コントロール
│   │   ├── LocationInput.tsx
│   │   ├── ActivitySelector.tsx
│   │   ├── TargetModeSelector.tsx  # 距離/時間モード切替
│   │   ├── SpeedInput.tsx          # ペース・速度入力
│   │   ├── DistanceInput.tsx
│   │   ├── FatigueSlider.tsx       # 疲労度スライダー
│   │   ├── ScenerySelector.tsx
│   │   ├── CollapsibleSection.tsx  # 折りたたみセクション
│   │   └── GenerateButton.tsx
│   ├── RouteInfo/
│   │   └── RouteStats.tsx
│   ├── SaveRouteDialog.tsx
│   └── Header.tsx
├── lib/
│   ├── db/                     # データベース設定
│   │   ├── index.ts
│   │   └── schema.ts
│   ├── services/               # 外部APIサービス
│   │   ├── osrm.ts
│   │   ├── nominatim.ts
│   │   ├── overpass.ts
│   │   └── routeGenerator.ts
│   ├── utils/
│   │   ├── geoCalculations.ts
│   │   ├── exportRoute.ts      # エクスポート機能
│   │   └── routeSimplifier.ts  # ルート単純化
│   └── types.ts
├── middleware.ts               # Clerk認証ミドルウェア
├── drizzle.config.ts
└── package.json
```

## セキュリティとプライバシー

- 保存APIはClerk認証に加えて、本文サイズ・文字数・列挙値・緯度経度・GeoJSON点数を検証します。
- 保存したルートは既定で非公開です。公開に変更すると、経路・開始地点・説明が第三者から閲覧可能になります。
- 公開APIの応答には内部のClerkユーザーIDを含めません。
- 本番環境のシークレットはVercel等の環境変数にのみ設定し、`.env.local` はコミットしないでください。

## 外部サービス

### Clerk (認証)

1. [Clerk Dashboard](https://dashboard.clerk.com) でアカウント作成
2. 新規アプリケーション作成
3. API Keys をコピーして環境変数に設定

### Turso (データベース)

1. [Turso](https://turso.tech) でアカウント作成
2. CLIでデータベース作成
3. 接続URL とトークンを環境変数に設定

### 使用API（無料・登録不要）

- **OSRM**: ルーティング計算
- **Nominatim**: 住所検索・逆ジオコーディング
- **Overpass**: OpenStreetMapのPOIデータ取得

## デプロイ

### Vercel（推奨）

1. [Vercel Dashboard](https://vercel.com/dashboard) で「Add New」→「Project」
2. GitHubリポジトリをインポート
3. 環境変数を設定（下記参照）
4. 「Deploy」をクリック

#### 環境変数の設定

| 変数名 | 説明 |
|--------|------|
| `TURSO_DATABASE_URL` | Tursoデータベース接続URL |
| `TURSO_AUTH_TOKEN` | Turso認証トークン |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk公開キー |
| `CLERK_SECRET_KEY` | Clerkシークレットキー |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/sign-up` |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL` | `/` |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL` | `/` |
| `NEXT_PUBLIC_APP_URL` | デプロイ後のURL |

#### Vercel CLI を使う場合

```bash
npm i -g vercel
vercel
```

## ライセンス

MIT
