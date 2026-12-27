# Silnik produkcji pionowych filmów MP4 – marka „Nie Przepłacaj”

Silnik stoi w folderze `engine/` i jest niezależny od panelu React w `src/`. Nie zmienia działania panelu, deploy.yml, danych użytkownika ani Firebase.

## Wymagania
- Node.js >= 22
- Klucze API: OpenRouter (scenariusz AI) i Google Cloud Text-to-Speech (lektor syntetyczny)

## Instalacja
```bash
cd engine
cp .env.example .env
# uzupełnij klucze w .env
npm install
```

## Uruchomienie produkcji filmu
```bash
npm run video -- --topic odkladanie-10-zl
```

Wynik trafia do `engine/out/<data>-<temat>/`:
- `video.mp4` – gotowy pionowy film 1080×1920, H.264 + AAC
- `script.json` – scenariusz (tekst lektora po podmianie placeholderów)
- `publish.json` – tytuł, opis i hashtagi osobno dla YouTube, Instagrama i Facebooka
- `audit.json` – dane, wyniki, założenia, źródła, model, głos, data, długość, liczba znaków TTS

## Tematy danych
- `odkladanie-10-zl` – gotowy do renderu od razu (czysta arytmetyka, brak źródeł wymaganych)
- `koszt-czuwania` – wymaga uzupełnienia danych (moc, godziny, cena kWh); brak danych = przerwanie z komunikatem

## Zasady produkcji
- Zero wizerunku i głosu właściciela; lektor wyłącznie syntetyczny (Google TTS).
- Liczby liczy wyłącznie kod; AI nie podaje ani nie zmienia żadnej kwoty, stawki, procentu ani okresu.
- Brak lub nieaktualność danych, błąd API, niezaliczona kontrola = przerwanie produkcji z komunikatem po polsku i kodem wyjścia != 0.
- Bez porad inwestycyjnych, obietnic zysku i udawania eksperta.

## GitHub Actions
Workflow `.github/workflows/render-video.yml` (repozytorium główny) uruchamia render ręcznie (`workflow_dispatch` z wyborem tematu). Klucze pochodzą z GitHub Secrets (`OPENROUTER_API_KEY`, `GOOGLE_TTS_API_KEY`), nigdy nie są wypisywane w logach.

## Poza zakresem
Telegram, publikacja, harmonogram, analityka, generowanie muzyki, nowe moduły panelu.
