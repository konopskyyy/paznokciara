# Todoist MCP

Serwer [Model Context Protocol](https://modelcontextprotocol.io/) dla Todoist. Daje asystentom AI (OpenCode, Claude Desktop, Cursor itd.) dostęp do zadań, projektów, sekcji, etykiet i komentarzy przez oficjalne [Todoist API v1](https://developer.todoist.com/api/v1/).

Serwer działa po stdio, ma 32 narzędzia i obsługuje paginację, ponawianie zapytań przy limitach oraz tryb tylko do odczytu.

> **Oficjalny serwer Todoist (OAuth).** Doist udostępnia hostowany serwer MCP pod `https://ai.todoist.net/mcp`. Nie wymaga tokena — logujesz się przez OAuth (zakres `data:read_write`). Jeśli chcesz po prostu podłączyć Todoist do klienta MCP, użyj oficjalnego adresu. Ten projekt jest alternatywą dla osób, które chcą lokalnego serwera, własnych narzędzi albo pracy na osobnym tokenie API.


## Wymagania

- Node.js 20 lub nowszy
- Konto Todoist i osobisty token API

## Instalacja

```sh
git clone git@github.com:konopskyyy/paznokciara.git todoist-mcp
cd todoist-mcp
npm install
npm run build
```

## Token API

1. Otwórz Todoist → **Ustawienia** → **Integracje** → **Programista**.
2. Skopiuj **Token API**.
3. Zapisz go w pliku konfiguracyjnym (zalecane) albo w zmiennej środowiskowej `TODOIST_API_TOKEN`. Nie commituj tokenu do repozytorium.

Zalecany sposób — plik poza repozytorium, czytany automatycznie przy starcie:

```sh
mkdir -p ~/.config/todoist-mcp
printf '%s' 'TWÓJ_TOKEN' > ~/.config/todoist-mcp/token
chmod 600 ~/.config/todoist-mcp/token
```

Alternatywnie przekaż token jako `TODOIST_API_TOKEN`. Plik można wskazać też przez `TODOIST_API_TOKEN_FILE`.

Szybki test, czy token działa:

```sh
node dist/index.js
```

Serwer nie wypisuje nic na stdout (to kanał protokołu MCP). Na stderr powinno pojawić się `[todoist-mcp] running on stdio (read-write)`.

## Konfiguracja

### OpenCode (V2)

Dodaj wpis w `opencode.jsonc` (projektowym lub globalnym `~/.config/opencode/opencode.jsonc`):

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "todoist": {
        "type": "local",
        "command": ["node", "/ABSOLUTE/PATH/todoist-mcp/dist/index.js"],
        "environment": {
          "TODOIST_API_TOKEN": "{env:TODOIST_API_TOKEN}"
        }
      }
    }
  }
}
```

Jeśli token jest w pliku `~/.config/todoist-mcp/token`, sekcja `environment` nie jest potrzebna — serwer odczyta plik sam.

Następnie sprawdź połączenie:

```sh
opencode mcp list
```

### Claude Desktop

Plik `claude_desktop_config.json`:

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "todoist": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/todoist-mcp/dist/index.js"],
      "env": {
        "TODOIST_API_TOKEN": "twój_token"
      }
    }
  }
}
```

### Cursor / inne klienty

Klienty obsługujące format `mcpServers` używają tej samej konfiguracji co Claude Desktop. Jeśli klient wspiera tylko zdalne serwery HTTP, postaw przed nim lokalny proxy — ten serwer celowo działa po stdio.

## Zmienne środowiskowe

| Zmienna | Wymagana | Domyślnie | Opis |
| --- | --- | --- | --- |
| `TODOIST_API_TOKEN` | tak* | — | Osobisty token API Todoist. |
| `TODOIST_TOKEN` | nie | — | Alternatywna nazwa tokenu (fallback). |
| `TODOIST_API_TOKEN_FILE` | nie | `~/.config/todoist-mcp/token` | Plik z tokenem; czytany, gdy brak zmiennej. Domyślna ścieżka jest opcjonalna. |
| `TODOIST_API_BASE_URL` | nie | `https://api.todoist.com/api/v1` | Bazowy URL API (przydatne do testów). |
| `TODOIST_TIMEOUT_MS` | nie | `30000` | Limit czasu pojedynczego żądania w milisekundach. |
| `TODOIST_READ_ONLY` | nie | `0` | `1`/`true`/`yes` ukrywa wszystkie narzędzia modyfikujące dane. |

\* Token może pochodzić ze zmiennej albo z pliku — wystarczy jedno źródło.

## Narzędzia

### Odczyt

| Narzędzie | Opis |
| --- | --- |
| `todoist_get_user` | Dane zalogowanego użytkownika (test tokenu). |
| `todoist_list_projects` | Lista aktywnych projektów. |
| `todoist_get_project` | Pojedynczy projekt. |
| `todoist_list_sections` | Sekcje, opcjonalnie w obrębie projektu. |
| `todoist_list_labels` | Wszystkie etykiety. |
| `todoist_list_tasks` | Aktywne zadania; filtr po projekcie, sekcji, rodzicu, etykiecie lub ID. |
| `todoist_get_task` | Pojedyncze aktywne zadanie. |
| `todoist_filter_tasks` | Zapytania w składni filtrów Todoist, np. `today`, `overdue`, `7 days`, `p1 & @work`. |
| `todoist_list_completed_tasks` | Zadania ukończone w zakresie dat. |
| `todoist_get_productivity_stats` | Statystyki produktywności. |
| `todoist_list_comments` | Komentarze zadania albo projektu. |

### Zapis

| Narzędzie | Opis |
| --- | --- |
| `todoist_create_task` | Tworzenie zadania (także podzadania), daty naturalne przez `due_string`. |
| `todoist_update_task` | Aktualizacja pól zadania. |
| `todoist_quick_add_task` | Quick Add, np. `Kup mleko jutro #Zakupy @dom p1`. |
| `todoist_move_task` | Przeniesienie do projektu, sekcji lub pod innego rodzica. |
| `todoist_complete_task` | Zamknięcie zadania (cykliczne przechodzi do następnego wystąpienia). |
| `todoist_reopen_task` | Ponowne otwarcie zadania. |
| `todoist_delete_task` | Trwałe usunięcie zadania. |
| `todoist_create_project` | Nowy projekt lub podprojekt. |
| `todoist_update_project` | Aktualizacja projektu. |
| `todoist_archive_project` | Archiwizacja projektu. |
| `todoist_unarchive_project` | Przywrócenie projektu z archiwum. |
| `todoist_delete_project` | Trwałe usunięcie projektu wraz z zadaniami. |
| `todoist_create_section` | Nowa sekcja w projekcie. |
| `todoist_update_section` | Zmiana nazwy, opisu lub kolejności sekcji. |
| `todoist_delete_section` | Usunięcie sekcji (zadania pozostają). |
| `todoist_create_label` | Nowa etykieta. |
| `todoist_update_label` | Aktualizacja etykiety. |
| `todoist_delete_label` | Usunięcie etykiety ze wszystkich zadań. |
| `todoist_create_comment` | Komentarz do zadania lub projektu. |
| `todoist_update_comment` | Zmiana treści komentarza. |
| `todoist_delete_comment` | Trwałe usunięcie komentarza. |

Wszystkie operacje `delete_*` mają w metadanych `destructiveHint: true`, więc klient MCP może wymagać potwierdzenia. Jeśli nie chcesz w ogóle dopuszczać zapisu, ustaw `TODOIST_READ_ONLY=1`.

## Zachowanie i ograniczenia

- **Paginacja** — narzędzia listujące zwracają `{ "results": [...], "next_cursor": "..." }`. Gdy `next_cursor` nie jest `null`, trzeba powtórzyć wywołanie z tym kursorem, aby dostać kolejną stronę.
- **Priorytety** — w API Todoist `1` oznacza najwyższy priorytet (p1), a `4` najniższy (p4).
- **Daty** — najwygodniej używać `due_string` („jutro o 9”, „every Monday”). `due_date` to `YYYY-MM-DD`, a `due_datetime` to pełny RFC 3339.
- **Komentarze** — `todoist_list_comments` i `todoist_create_comment` wymagają dokładnie jednego z `task_id` albo `project_id`.
- **Zakres** — serwer obsługuje zadania, projekty, sekcje, etykiety, komentarze, historię i statystyki. Nie obsługuje przypomnień, szablonów, folderów, workspace'ów ani uploadu plików.
- **Uwierzytelnianie** — używany jest osobisty token API. OAuth nie jest zaimplementowany.
- **Limity** — przy HTTP 429 serwer ponawia żądanie z poszanowaniem nagłówka `Retry-After`; błędy sieciowe i 5xx są ponawiane tylko dla bezpiecznych zapytań GET.

## Rozwój

```sh
npm run dev        # uruchomienie ze źródeł (tsx)
npm run typecheck  # sprawdzenie typów
npm test           # testy klienta API i serwera MCP (mock HTTP)
npm run build      # kompilacja do dist/
```

Testy nie wymagają prawdziwego konta Todoist — używają lokalnego serwera HTTP i transportu in-memory.

## Bezpieczeństwo

- Token ma pełny dostęp do Twojego konta Todoist. Traktuj go jak hasło.
- Trzymaj token w zmiennych środowiskowych lub w lokalnym pliku ignorowanym przez git, nigdy w `opencode.json` w repozytorium.
- Do eksperymentów ustaw `TODOIST_READ_ONLY=1`.
- Serwer nie loguje tokenu ani treści żądań.

## Licencja

MIT — patrz [LICENSE](LICENSE).
