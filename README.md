# QA OneShop Stop — Autonomous BDD Test Case Generator

An AI-powered tool that **automatically generates Cucumber BDD feature files** from multiple requirement sources:

| Source | What it does |
|---|---|
| **User Story** | Paste free-text requirements, acceptance criteria, or user stories |
| **Jira Issue** | Fetch a single Jira ticket by key (e.g. `PROJ-1234`) |
| **Jira JQL** | Run a JQL query and bulk-generate feature files for every result |
| **Confluence** | Extract requirements from a Confluence page (URL or page ID) |
| **Figma** | Parse UI components, text labels, and page structure from a Figma design file |
| **Multi-Source** | Combine any/all of the above into one comprehensive feature file |

---

## Quick Start

### 1. Prerequisites

- Python 3.10+
- An OpenAI API key **or** Azure OpenAI deployment

### 2. Install

```bash
cd "QA Oneshop Stop"
pip install -r requirements.txt
```

### 3. Configure

Copy the example env file and fill in your credentials:

```bash
cp .env.example .env
```

**Required** — set at least one AI provider:

| Variable | Description |
|---|---|
| `AI_PROVIDER` | `openai` or `azure` |
| `OPENAI_API_KEY` | Your OpenAI key (if provider = openai) |
| `AZURE_OPENAI_ENDPOINT` | Azure endpoint (if provider = azure) |
| `AZURE_OPENAI_API_KEY` | Azure key (if provider = azure) |
| `AZURE_OPENAI_DEPLOYMENT` | Deployment name (if provider = azure) |

**Optional** — fill these to enable the respective integrations:

| Variable | Description |
|---|---|
| `JIRA_BASE_URL` | e.g. `https://your-org.atlassian.net` |
| `JIRA_EMAIL` | Atlassian account email |
| `JIRA_API_TOKEN` | Jira API token |
| `CONFLUENCE_BASE_URL` | e.g. `https://your-org.atlassian.net/wiki` |
| `CONFLUENCE_EMAIL` | Atlassian account email |
| `CONFLUENCE_API_TOKEN` | Confluence API token |
| `FIGMA_ACCESS_TOKEN` | Figma personal access token |

### 4. Run

```bash
python app.py
```

Open **http://localhost:5000** in your browser.

---

## How It Works

```
 Input Sources              AI Engine                Output
┌──────────────┐       ┌──────────────────┐      ┌──────────────┐
│  User Story  │──┐    │                  │      │              │
│  Jira Issue  │──┤    │  OpenAI / Azure  │      │  .feature    │
│  Jira JQL    │──┼───>│  GPT-4o          │─────>│  file(s)     │
│  Confluence  │──┤    │  (BDD Specialist)│      │              │
│  Figma       │──┘    │                  │      │              │
└──────────────┘       └──────────────────┘      └──────────────┘
```

1. **Fetch** — The integration client pulls structured data from the selected source.
2. **Transform** — The data is converted into a rich prompt context.
3. **Generate** — The AI engine produces a complete Gherkin `.feature` file covering happy paths, negative flows, edge cases, and data-driven scenarios.
4. **Save** — The feature file is saved to the `output/` directory and displayed in the UI.

---

## API Reference

### `POST /api/generate`

| Field | Type | Description |
|---|---|---|
| `source` | string | `user_story`, `jira`, `jira_jql`, `confluence`, `figma`, `multi` |
| `story_text` | string | Free-text requirement (for `user_story` / `multi`) |
| `issue_key` | string | Jira key like `PROJ-123` (for `jira`) |
| `jql` | string | JQL query (for `jira_jql`) |
| `page_url` | string | Confluence URL or page ID (for `confluence`) |
| `figma_url` | string | Figma file URL (for `figma`) |
| `extra_instructions` | string | Optional hints for the generator |

### `GET /api/health`

Returns `{"status": "ok", "provider": "openai|azure"}`.

---

## Project Structure

```
QA Oneshop Stop/
├── app.py                          # Flask application & API routes
├── config.py                       # Environment-based configuration
├── requirements.txt                # Python dependencies
├── .env.example                    # Template for environment variables
├── generators/
│   ├── ai_engine.py                # OpenAI / Azure OpenAI wrapper
│   └── feature_generator.py        # Orchestrator: fetch → transform → generate → save
├── integrations/
│   ├── jira_client.py              # Jira Cloud REST API client
│   ├── confluence_client.py        # Confluence Cloud REST API client
│   └── figma_client.py             # Figma REST API client
├── templates/
│   └── index.html                  # Web UI
├── static/
│   ├── style.css                   # Styles
│   └── app.js                      # Frontend logic
└── output/                         # Generated .feature files
```
