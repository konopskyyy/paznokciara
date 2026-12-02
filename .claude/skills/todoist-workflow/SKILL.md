---
name: todoist-workflow
description: >-
  Workflow zadań Todoist dla projektu Paznokciara, wspólny dla OpenCode i Claude
  Code. Użyj przy wyborze następnego zadania, tworzeniu zadań lub epików,
  przejmowaniu zadania, otwieraniu PR, przenoszeniu do Review/Blocked i zamykaniu.
  Zawiera granulację, rozwiązywanie configu, protokół claim oraz DoR/DoD.
---

# Todoist workflow

## 0. Język

- **Z użytkownikiem komunikujesz się po polsku** (`language.communication`): pytania, odpowiedzi, podsumowania, statusy, opisy błędów i komentarze w Todoist.
- Treść zadań i komentarzy w Todoist: **polski** (`language.tasks`). Wyjątek: ustrukturyzowane nagłówki protokołu (`claimed by`, `blocked by`, `released by`, `done by`) zostają po angielsku, żeby dały się parsować.
- Kod, testy, commity, PR, nazwy zmiennych i plików: **angielski** (`language.code`).
- Nazw technicznych nie tłumacz na siłę — zostawiaj w oryginale, np. „PR jest w `Review`, CI zielone”.
- Jeśli użytkownik poprosi o inny język odpowiedzi, stosuj się do prośby tylko w tej sesji; nie zmieniaj configu bez polecenia.

## Zasady nadrzędne

- **Todoist jest jedynym backlogiem.** GitHub Issues tylko dla zgłoszeń z zewnątrz; każde dostaje link do zadania Todoist.
- **1 zadanie = 1 PR = 1 sesja agenta = 1 weryfikowalny efekt.**
- **Nie zgaduj ID.** Projekt, sekcje i etykiety rozwiązuj po nazwach przy każdym uruchomieniu.
- **Nie twórz projektu, sekcji ani etykiety, jeśli nie istnieje.** Zatrzymaj się i zapytaj.
- **Nie przejmuj zadania innego agenta.** Jeden agent = jedno aktywne zadanie.
- **Nie rozszerzaj zakresu.** Nowe odkrycia → `Backlog`.
- **Bez sekretów** w zadaniach, komentarzach, PR i logach.
- **Komunikacja z użytkownikiem: polski.** Kod, testy, commity i PR: angielski. Szczegóły w sekcji 0.

## 1. Konfiguracja

Plik: `.agents/todoist.json` w rootcie repo. Root ustal przez `git rev-parse --show-toplevel`; nie zakładaj CWD.

Kolejność ustalania wartości:

1. zmienne środowiskowe: `TODOIST_PROJECT`, `TODOIST_SECTION`, `TODOIST_AGENT`,
2. `.agents/todoist.json`,
3. brak wartości → zatrzymaj się i zapytaj człowieka.

Rozwiązywanie nazw na ID:

- projekty: dokładne dopasowanie nazwy, bez rozróżniania wielkości liter,
- sekcje: w obrębie rozwiązania projektu,
- etykiety: globalnie,
- 0 wyników albo więcej niż 1 → **stop**, nie zgaduj i nie twórz obiektu,
- ID są ważne tylko w tej sesji; nie zapisuj ich do plików ani dokumentacji.

## 2. Tożsamość agenta

- `TODOIST_AGENT` ma pierwszeństwo.
- Bez env: Claude Code → `claude`, OpenCode → `opencode`.
- Jeśli nie potrafisz jednoznacznie ustalić, zapytaj.
- Mapowanie na label bierz z `agents` w configu.
- Zadania `agent:human` są **nigdy** automatycznie przejmowane.

## 3. Model zadania

| Rozmiar | Czas | Zasada |
|---|---:|---|
| S | 15–45 min | Jeden plik lub obszar |
| M | 45–120 min | Domyślne zadanie: 1 PR, 1 sesja |
| L | 2–4 h | Najpierw podziel na 2–3 zadania |
| XL | > 4 h | To epik, nie zadanie |

Twarde limity:

- diff ≤ 400 linii i ≤ 5 plików,
- jedno kryterium akceptacji możliwe do sprawdzenia,
- brak otwartych decyzji produktowych,
- zadanie da się skończyć w jednej sesji.

Epik:

- sekcja `Roadmap`, label `type:epic` + `epic:<slug>` (np. `epic:m0`),
- horyzont 1–2 tygodni,
- przed startem rozbity na zadania,
- zadania kopiują label `epic:<slug>` od epika.

**Zakaz `parentId` dla zadań workflow.** Todoist nie łączy parent z sekcją: przeniesienie do sekcji usuwa parent. Hierarchię zastępuje label epika.

## 4. Sekcje

| Klucz | Sekcja | Znaczenie | Kto przenosi |
|---|---|---|---|
| `roadmap` | Roadmap | Epiki i milestones | człowiek |
| `backlog` | Backlog | Pomysły, brak pełnego DoR | dowolny agent przy tworzeniu |
| `ready` | Ready | Spełnia DoR, można brać | człowiek lub agent przy promocji |
| `inProgress` | In Progress | Przejęte, jest claim | właściciel zadania |
| `review` | Review | PR otwarty, CI zielone | właściciel zadania |
| `blocked` | Blocked | Zablokowane, powód w komentarzu | właściciel lub człowiek |

Ukończenie = checkbox w Todoist, nie osobna sekcja.

## 5. Wybór następnego zadania

1. Rozwiąż projekt i sekcję `ready`.
2. Pobierz zadania z `Ready`.
3. Odfiltruj:
   - ma własny label `agent:<ja>`,
   - nie ma label innego agenta,
   - nie jest `type:epic`,
   - spełnia DoR,
   - deklarowany czas ≤ `workflow.maxTaskMinutes`; jeśli brak `duration`, oceń z opisu.
4. Sortuj: `p1` → `p4`, potem najstarsze `addedAt`.
5. Przeczytaj komentarze. Jeśli istnieje claim innego agenta — pomiń.
6. Wybierz **jedno** zadanie.

Jeśli masz już zadanie w `In Progress` ze swoim labelem, dokończ je albo je zwolnij. Nie claimuj drugiego.

Promocja `Backlog → Ready` jest dozwolona tylko dla zadania z własnym labelem agenta, które ma pełne kryteria akceptacji, rozwiązane zależności i brak otwartej decyzji. Dodaj komentarz `promoted by <agent> — DoR met`. W przeciwnym razie zostaw w `Backlog` i zgłoś.

## 6. Claim

Todoist nie ma atomowego locka. Reguła: **najwcześniejszy komentarz claim wygrywa**.

1. Przeczytaj zadanie i komentarze ponownie, świeżo z API.
2. Jeśli istnieje jakikolwiek claim innego agenta — pomiń zadanie.
3. Dodaj komentarz:

```text
claimed by <agent>
branch: task/<task-id>-<slug>
started: <ISO-8601>
session: <id sesji, jeśli dostępne>
```

4. Przeczytaj komentarze jeszcze raz. Jeśli istnieje wcześniejszy claim — dodaj komentarz `released by <agent> — lost claim race`, zostań w `Ready` i zakończ.
5. Jeśli Twój claim jest najwcześniejszy — przenieś zadanie do `In Progress`.
6. Utwórz worktree i branch `task/<task-id>-<slug>`.

Slug: małe litery ASCII, myślniki, maks. 40 znaków, z tytułu zadania. Branch zawsze z pełnym ID zadania.

## 7. Praca

- Nigdy nie commituj bezpośrednio na `main`.
- Jeden worktree na zadanie.
- Conventional commits.
- Trzymaj się zakresu z opisu. Nie dodawaj funkcji „przy okazji”.
- Nowe odkrycia → nowe zadanie w `Backlog` z labelem epika i linkiem do bieżącego zadania. Nie rozszerzaj obecnego PR.
- Nie zostawiaj `TODO` w kodzie bez odpowiadającego zadania w Todoist.
- Jeśli utkniesz na dłużej niż 30 min — patrz sekcja Blocked.

## 8. PR i Review

- PR tytuł: `type(area): krótki opis`.
- W opisie PR: link `Todoist: https://app.todoist.com/app/task/<task-id>` oraz checklist kryteriów akceptacji.
- Po otwarciu PR przenieś zadanie do `Review` i dodaj komentarz z URL PR i statusem CI.
- Merge tylko przy zielonym CI i zatwierdzeniu człowieka, chyba że człowiek wyraźnie zlecił auto-merge.
- Squash merge.

## 9. Done

Zadanie można zamknąć dopiero, gdy:

- [ ] PR zmergowany,
- [ ] CI zielone,
- [ ] kryteria akceptacji spełnione,
- [ ] testy dodane lub zaktualizowane,
- [ ] docs/ADR zaktualizowane, jeśli dotyczy,
- [ ] brak nowych `TODO` bez zadania,
- [ ] komentarz z linkiem do PR.

Po spełnieniu: oznacz zadanie jako ukończone i dodaj komentarz `done by <agent> — PR <url>`.

## 10. Blocked i zwolnienie zadania

Gdy zadania nie da się dokończyć:

1. Przenieś do `Blocked`.
2. Dodaj komentarz:

```text
blocked by <agent>
reason: <konkret>
tried: <co zostało sprawdzone>
unblock when: <warunek>
```

Gdy kończysz sesję bez ukończenia:

- PR otwarty → `Review`,
- zablokowane → `Blocked`,
- porzucasz pracę → komentarz `released by <agent>` i powrót do `Ready`.

Nigdy nie zostawiaj zadania w `In Progress` bez ważnego claimu i bez komentarza.

## 11. Tworzenie zadań

Przed utworzeniem sprawdź, czy podobne zadanie już nie istnieje. Jeśli istnieje — dodaj komentarz/link zamiast duplikatu.

Definition of Ready:

- jednoznaczny efekt i kryteria akceptacji,
- rozwiązane zależności,
- brak otwartej decyzji produktowej,
- zakres na jedną sesję,
- przypisany dokładnie jeden `agent:*`, jeśli zadanie ma iść do `Ready`.

Szablon opisu:

```md
## Cel
Co ma działać i po co.

## Kontekst
Linki do dokumentów, decyzji i poprzednich zadań.

## Zakres
- Co wchodzi
- Czego świadomie nie robimy

## Kryteria akceptacji
- [ ] Sprawdzalny efekt
- [ ] Test lub przypadek brzegowy

## Definition of Done
- [ ] Testy
- [ ] CI zielone
- [ ] Docs/ADR jeśli dotyczy
- [ ] PR zlinkowany

## Zależności
- ...
```

Pola:

- `content`: tryb rozkazujący, konkret,
- `description`: pełny szablon,
- `priority`: zgodnie z mapą w configu,
- `duration`: `90m`, `2h` itd.; brak sztucznych dat,
- `labels`: co najmniej jedna `area:*`, dokładnie jedna `type:*`, `agent:*` tylko gdy `Ready`, plus `epic:<slug>`,
- `sectionId`: domyślnie `Backlog`, `Ready` tylko przy spełnionym DoR,
- `parentId`: **nie używaj**.

Nowe zadania podczas pracy nad innym zadaniem zawsze trafiają do `Backlog`.

## 12. Aktualizacja i zamykanie

- Nie wysyłaj ponownie niezmienionych `projectId` / `sectionId` — API traktuje je jako move.
- Daty i duration zmieniaj operacją reschedule, nie pełnym update.
- Komentarz powiadamia tylko osoby wskazane w `notifyUsers`; samo `@` w treści nie powiadamia.
- Zadanie zamykaj dopiero po merge i spełnieniu kryteriów akceptacji.

## 13. Błędy i bezpieczeństwo

- Brak MCP lub tokenu → zatrzymaj się i pokaż dokładny błąd. Nie obchodź tego ręcznym REST-em.
- 0 lub >1 dopasowań nazwy → stop.
- `429` / `5xx` → jedna ponowna próba z backoffem, potem stop.
- Nigdy nie twórz awaryjnie projektu, sekcji ani etykiety.
- Nie loguj tokenu ani nagłówków autoryzacji.

## 14. Checklista

Przed claimem:

- [ ] config odczytany, nazwy rozwiązane,
- [ ] zadanie w `Ready`, własny label, brak cudzego claimu,
- [ ] DoR spełniony, czas ≤ 120 min.

Przed PR:

- [ ] diff ≤ 400 linii / ≤ 5 plików,
- [ ] testy przechodzą,
- [ ] brak sekretów.

Przed Done:

- [ ] merge wykonany,
- [ ] CI zielone,
- [ ] kryteria akceptacji odhaczone,
- [ ] komentarz z linkiem do PR.
