# Hochzeit Verena & Ben – Bildergalerie

Eine kostenlose, dauerhaft nutzbare Website, auf der **jeder ohne Anmeldung**
Bilder in einen **eigenen, benannten Ordner** hochladen, sie ansehen und
herunterladen kann.

- **Design:** minimalistisch in Schwarz-Weiß mit dezenten grauen Sonnenblumen-Akzenten
- **Hosting:** GitHub Pages (kostenlos, kein Zeitlimit)
- **Bildspeicher:** Supabase Storage (kostenloses Kontingent)
- **Keine Programmierung nötig** – du trägst nur zwei Werte ein

---

## Funktionen

- Ordneransicht: jede Person lädt in einen eigenen Ordner (z. B. „Familie Müller“)
- Ordner selbst erstellen und benennen
- Drag-and-Drop-Upload oder „Dateien auswählen“
- Automatische Galerie mit Vorschaubildern (Lazy Loading)
- Vollbildansicht per Klick, inkl. Weiter/Zurück und Tastatursteuerung
- Download-Button für jedes Bild
- Ordnersuche und Sortierung (neueste, alphabetisch, meiste Bilder)
- Anzeige der Bildanzahl je Ordner
- Vollständig responsive für Smartphone und Desktop
- Unterstützt JPEG, PNG, WEBP, GIF, HEIC u. a.

---

## Enthaltene Dateien

```
index.html          Aufbau der Seite
style.css           Design (Schwarz-Weiß + Sonnenblume)
script.js           Logik: Ordner, Upload, Galerie, Lightbox
config.js           >>> HIER trägst du deine Supabase-Daten ein <<<
assets/sunflower.png  Sonnenblumen-Akzent (Header & Footer)
README.md           Diese Anleitung
```

---

## Einrichtung in 3 Schritten

### Schritt 1 – Supabase-Projekt anlegen

1. Gehe auf **https://supabase.com** und erstelle ein kostenloses Konto.
2. Klicke auf **New Project**, vergib einen Namen und ein Datenbank-Passwort.
3. Warte, bis das Projekt fertig eingerichtet ist (ca. 1–2 Minuten).

### Schritt 2 – Storage-Bucket „bilder“ erstellen

1. Öffne links im Menü **Storage**.
2. Klicke **New bucket**.
3. Name: **`bilder`** (exakt so, klein geschrieben).
4. Aktiviere **Public bucket** (damit Bilder ohne Anmeldung sichtbar sind).
5. Klicke **Create bucket**.

**Wichtig – Zugriffsregeln (Policies), damit jeder hochladen darf:**

1. Gehe zu **Storage → Policies** (oder **Database → Policies** für die Tabelle `storage.objects`).
2. Erstelle für den Bucket `bilder` Regeln, die für alle erlaubt sind. Am
   einfachsten über den **SQL Editor** (linkes Menü → New query) mit folgendem Code:

```sql
-- Jeder darf Bilder ansehen
create policy "Public read"
on storage.objects for select
using ( bucket_id = 'bilder' );

-- Jeder darf hochladen
create policy "Public upload"
on storage.objects for insert
with check ( bucket_id = 'bilder' );
```

> Diese Regeln erlauben bewusst offenen Upload/Download – ideal für einen
> privaten Gäste-Link. Teile die Adresse nur mit euren Gästen.

### Schritt 3 – Zugangsdaten in `config.js` eintragen

1. In Supabase: **Project Settings → API**.
2. Kopiere die **Project URL** und den **anon public** Key.
3. Öffne `config.js` und trage beides ein:

```js
const CONFIG = {
  SUPABASE_URL: "https://deinprojekt.supabase.co",
  SUPABASE_KEY: "eyJhbGciOi... (dein anon public Key)",
  BUCKET: "bilder",
}
```

Speichern – fertig. Die Seite funktioniert jetzt lokal, wenn du `index.html`
über einen kleinen Webserver öffnest (nicht per Doppelklick, siehe Hinweis unten).

---

## Online stellen mit GitHub Pages (kostenlos)

1. Erstelle ein kostenloses Konto auf **https://github.com**.
2. Klicke oben rechts auf **+ → New repository**.
   - Name z. B. `hochzeit-galerie`
   - **Public** auswählen
   - **Create repository**
3. Lade alle Dateien hoch:
   - **Add file → Upload files**
   - Ziehe `index.html`, `style.css`, `script.js`, `config.js`, `README.md`
     und den Ordner `assets` hinein.
   - **Commit changes**
4. Aktiviere GitHub Pages:
   - **Settings → Pages**
   - Bei **Source**: Branch **main** (bzw. **master**), Ordner **/ (root)**
   - **Save**
5. Nach kurzer Zeit erscheint deine öffentliche Adresse, z. B.:

```
https://deinname.github.io/hochzeit-galerie/
```

Diesen Link kannst du an alle Gäste weitergeben. Kein Zeitlimit, keine Kosten.

---

## Bedienung für Gäste

1. Link öffnen.
2. **„＋ Neuen Ordner erstellen“** klicken und den eigenen Namen eingeben
   (z. B. „Lisa“ oder „Familie Müller“).
3. Bilder per Drag-and-Drop oder über **„Dateien auswählen“** hochladen.
4. Zum Ansehen auf ein Bild tippen – mit Weiter/Zurück durchblättern.
5. **Download** lädt das Originalbild herunter.
6. **„← Zurück zur Übersicht“** zeigt wieder alle Ordner.

---

## Häufige Fragen

**Die Seite zeigt „Ordner konnten nicht geladen werden“.**
Prüfe, ob der Bucket exakt `bilder` heißt, **Public** ist und die
Policies aus Schritt 2 angelegt wurden.

**Es passiert nichts / weißer Bereich.**
Wurde `config.js` korrekt ausgefüllt? Ohne gültige URL und Key zeigt die Seite
einen Hinweis an.

**Upload schlägt fehl.**
Meist fehlt die Upload-Policy (INSERT) aus Schritt 2.

**Bilder öffnen lokal nicht.**
Beim lokalen Testen `index.html` über einen kleinen Server starten, z. B.
im Projektordner: `python -m http.server` und dann `http://localhost:8000`
öffnen. Online über GitHub Pages funktioniert alles direkt.

**Wie viel Speicher ist frei?**
Das kostenlose Supabase-Kontingent umfasst 1 GB Storage – für private
Feiern in der Regel ausreichend. Bei Bedarf lässt sich der Plan erweitern.

---

## Datenschutz-Hinweis

Der Zugriff erfolgt über einen offenen Bucket, damit Gäste ohne Anmeldung
hochladen und herunterladen können. Teile den Link deshalb nur mit euren
Gästen. Wer den Link nicht kennt, findet die Seite nicht.
