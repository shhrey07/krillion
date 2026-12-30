<div align="center">
  <img src="public/favicon.svg" alt="Krillion Icon" width="88" height="88" />
  <h1>KRILLION</h1>
  <p><strong>The deep-sea rarity trivia game.</strong></p>
  <p>
    <strong>Created by Shhrey.</strong> Obvious answers float. Rare answers sink you deeper.
  </p>

  <p>
    <a href="https://krillion.vercel.app">
      <img src="https://img.shields.io/badge/Play_Live-krillion.vercel.app-4de3ff?style=for-the-badge&labelColor=050a14" alt="Play Live" />
    </a>
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=white&labelColor=050a14" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white&labelColor=050a14" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white&labelColor=050a14" alt="Vite 6" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white&labelColor=050a14" alt="Tailwind CSS v4" />
  </p>

  <p>
    <a href="#-how-it-works">How It Works</a> •
    <a href="#-features">Features</a> •
    <a href="#-supported-ai-providers">AI Providers</a> •
    <a href="#-topics-browser">Topics</a> •
    <a href="#-local-development">Local Setup</a>
  </p>
</div>

---

## 🌊 How It Works

Each dive gives you **7 broad, open-ended prompts** with **25 seconds** on the clock. Obvious answers keep you near the surface, while rare, obscure, yet valid answers sink you deep into the ocean trench.

> **1 point = 10 meters of depth** (`700` points = `-7,000m` Hadal Trench floor)

| Tier | Points | Depth | Description |
| :--- | :---: | :---: | :--- |
| **Plankton** | `+10` | `-100m` | The answer everyone blurts out |
| **Too Clever** | `+15` | `-150m` | The "clever" pick everyone thinks of |
| **Schooler** | `+30` | `-300m` | Solid — swims with the school |
| **Rare** | `+60` | `-600m` | Genuinely uncommon pull |
| **Deep Cut** | `+85` | `-850m` | Seriously deep cut |
| **One in a Krillion** | `+100` | `-1,000m` | Trench-level obscurity |

---

## ✨ Features

- **Unlimited Dives (`∞`)** — Zero daily cooldowns, zero ads, and zero paywalls.
- **Broad Multi-Angle Prompts** — Every dive mixes 7 distinct prompt formats (trait-based, era-based, taxonomy, lateral/wordplay, sensory, situational, and fictional) and pre-generates a hidden **One in a Krillion** answer with trivia.
- **Retro Deep-Sea UI & Animations** — CRT scanlines, animated ocean descent with rising bubbles and tier-threshold flashes, 8-bit Web Audio synth, Colorblind palette, Low-Power mode, and 9 unlockable pixel Dive Buddies.
- **Mobile-First Keyboard & Viewport** — Built with `100dvh`, `interactive-widget=resizes-content`, `visualViewport` tracking, quick-clear input, and `Enter` navigation.
- **Privacy-First (`localStorage` Only)** — No backend database or tracking. All API keys, settings, dive history, and unlocked buddies stay strictly in your browser.

---

## 🤖 Supported AI Providers

Start playing immediately with **Puter.js** (free, no API key required), or pick any AI agent right from the start menu:

<details>
<summary><strong>View all 15 supported AI providers (Cloud + Localhost)</strong></summary>

| Category | Provider | Default Model | Auth |
| :--- | :--- | :--- | :--- |
| **Free / Browser-Native** | **Puter AI** *(Default)* | `gpt-4o-mini` | No API key required |
| **Cloud** | **Google Gemini** | `gemini-3.5-flash-lite` | API Key |
| **Cloud** | **OpenAI** | `gpt-4o-mini` | API Key |
| **Cloud** | **Anthropic Claude** | `claude-3-5-haiku-latest` | API Key |
| **Cloud** | **Groq** | `llama-3.3-70b-versatile` | API Key |
| **Cloud** | **OpenRouter** | `google/gemini-2.5-flash` | API Key |
| **Cloud** | **DeepSeek** | `deepseek-chat` | API Key |
| **Cloud** | **Mistral** | `mistral-small-latest` | API Key |
| **Cloud** | **xAI Grok** | `grok-3-mini` | API Key |
| **Cloud** | **Together AI** | `meta-llama/Llama-3.3-70B-Instruct-Turbo` | API Key |
| **Cloud** | **Fireworks AI** | `accounts/fireworks/models/qwen3-235b-a22b` | API Key |
| **Cloud** | **Cerebras** | `qwen-3.8-27b` | API Key |
| **Localhost** | **Ollama** | `llama3.2` | Optional (`http://localhost:11434/v1`) |
| **Localhost** | **LM Studio** | `local-model` | Optional (`http://localhost:1234/v1`) |
| **Custom** | **Custom OpenAI URL** | `default` | Optional (any `/v1/chat/completions`) |

</details>

> [!TIP]
> **Per-Provider Key Vault & Automatic Fallback:** Each provider stores its own API key independently. If your active AI provider hits a rate limit or goes offline, Krillion automatically falls back to your next available configured AI so your dive never stalls.

---

## 🧭 Topics Browser

Pick from **7 Trending Topics** in the quick drawer, open the **Topics Browser** for **48 curated packs** across 8 categories, or type **any custom topic**:

- `Science & Space` · `Pop Culture` · `World & History` · `Nature & Animals`
- `Food & Brands` · `Arts & Words` · `Games & Hobbies` · `Trending`

---

## 🛠️ Local Development

```bash
# 1. Clone the repository
git clone https://github.com/agnelfranciso/krollion.git
cd krillion

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev

# 4. Build for production
npm run build
```

---

## ⚖️ Disclaimer & License

- **Not Affiliated / Not Competing:** Krillion was created by **Shhrey**. Inspired by the original Krillion concept.
- **License:** Open-source under the [MIT License](LICENSE).
