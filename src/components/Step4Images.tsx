import { useState } from 'react';
import type { AppData, ImageData } from '../types';

const archiveSources = [
  { name: 'POLONA – Biblioteka Narodowa', url: 'https://polona.pl/', detail: 'Fotografie, pocztówki, mapy, grafiki i dawna prasa. W polu „Prawa” sprawdź status konkretnego obiektu.', search: (q: string) => `https://polona.pl/search/?query=${encodeURIComponent(q)}` },
  { name: 'Szukaj w Archiwach', url: 'https://www.szukajwarchiwach.gov.pl/', detail: 'Archiwalne fotografie i dokumenty. Sprawdź oznaczenie praw przy konkretnej jednostce.', search: (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`site:szukajwarchiwach.gov.pl ${q}`)}` },
  { name: 'Narodowe Archiwum Cyfrowe', url: 'https://www.nac.gov.pl/', detail: 'Zbiory NAC są udostępniane m.in. przez Szukaj w Archiwach. Dawny serwis audiovis.nac.gov.pl został zamknięty w 2026 r.', search: (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`site:szukajwarchiwach.gov.pl/web/narodowe-archiwum-cyfrowe ${q}`)}` },
];

export default function Step4Images({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const [query, setQuery] = useState(data.project.topic?.city || '');
  const [images, setImages] = useState<ImageData[]>(data.project.images);
  const [loading, setLoading] = useState(false);

  const searchCommons = async () => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrnamespace=6&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&format=json&origin=*`);
      const json = await res.json();
      const pages = json.query?.pages || {};
      const found: ImageData[] = [];
      for (const key of Object.keys(pages)) {
        const page = pages[key];
        const info = page.imageinfo?.[0] || {};
        const metadata = info.extmetadata || {};
        const license = (metadata.LicenseShortName?.value || '').trim();
        const normalized = license.toLowerCase();
        const allowed = /public domain|cc0|cc by(?:-sa)?(?:\s|$)/i.test(license) && !normalized.includes('nc') && !normalized.includes('nd');
        if (!allowed || !info.url) continue;
        found.push({
          id: `commons-${page.pageid}`, url: info.url, thumbUrl: info.thumburl || info.url,
          title: page.title || '', author: (metadata.Artist?.value || 'Nieznany').replace(/<[^>]*>/g, ''),
          license, licenseUrl: metadata.LicenseUrl?.value || '', sourceUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title || '')}`, source: 'wikimedia', downloaded: false,
        });
        if (found.length >= 12) break;
      }
      setImages(found);
      const next = { ...data };
      next.project.images = found;
      onUpdate(next);
      if (found.length === 0) alert('Nie znaleziono materiałów z rozpoznaną licencją dopuszczającą użycie komercyjne. Sprawdź archiwa lub dodaj własny plik.');
    } catch {
      alert('Błąd wyszukiwania. Otwórz archiwa w osobnej karcie i dodaj pobrane zdjęcia ręcznie.');
    } finally {
      setLoading(false);
    }
  };

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const added: ImageData[] = files.map(file => {
      const objectUrl = URL.createObjectURL(file);
      return {
        id: `${Date.now()}-${file.name}`, url: objectUrl, thumbUrl: objectUrl, title: file.name,
        author: 'Użytkownik – uzupełnij autora', license: 'Własne – potwierdź prawa do publikacji',
        licenseUrl: '', sourceUrl: '', source: 'upload', downloaded: true,
      };
    });
    const next = { ...data };
    next.project.images = [...images, ...added];
    setImages(next.project.images);
    onUpdate(next);
    e.target.value = '';
  };

  const updateImage = (id: string, field: 'author' | 'license' | 'licenseUrl' | 'sourceUrl', value: string) => {
    const nextImages = images.map(image => image.id === id ? { ...image, [field]: value } : image);
    setImages(nextImages);
    const next = { ...data };
    next.project.images = nextImages;
    onUpdate(next);
  };

  const removeImage = (id: string) => {
    const nextImages = images.filter(image => image.id !== id);
    setImages(nextImages);
    const next = { ...data };
    next.project.images = nextImages;
    onUpdate(next);
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="flex items-center gap-3 mb-3">
          <span className="step-badge">4</span>
          <div><h3 className="text-xl font-bold">Archiwum zdjęć i dokumentów</h3><p className="text-sm text-slate-400">Najpierw polskie archiwa. Wikimedia Commons jest źródłem uzupełniającym.</p></div>
        </div>
        <label className="label">Miasto, miejsce lub hasło do wyszukania</label>
        <div className="flex flex-col gap-2 sm:flex-row mb-4">
          <input className="input flex-1" value={query} onChange={e => setQuery(e.target.value)} placeholder="np. Zabrze kopalnia Guido 1930" />
          <button className="btn-secondary" onClick={searchCommons} disabled={loading}>{loading ? 'Wyszukiwanie…' : 'Szukaj uzupełniająco w Commons'}</button>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {archiveSources.map(source => (
            <article key={source.name} className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
              <h4 className="font-semibold text-cyan-300 mb-2">{source.name}</h4>
              <p className="text-xs leading-relaxed text-slate-400 mb-3">{source.detail}</p>
              <div className="flex flex-col gap-2">
                <a className="open-tab-btn justify-center text-sm" href={source.search(query || 'historia fotografia')} target="_blank" rel="noopener noreferrer">Szukaj w archiwum ↗</a>
                <a className="text-xs text-cyan-400 underline" href={source.url} target="_blank" rel="noopener noreferrer">Otwórz portal</a>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-bold mb-2">Dodaj pobrane materiały</h3>
        <p className="text-sm text-slate-400 mb-3">Dodawaj wyłącznie pliki, do których masz prawa lub których licencja pozwala na planowany sposób wykorzystania. Możesz dodać kilka zdjęć naraz.</p>
        <input type="file" accept="image/*" multiple onChange={handleFiles} className="input" />
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-3"><h3 className="text-lg font-bold">Biblioteka materiałów</h3><span className="text-sm text-slate-400">{images.length} plików</span></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {images.map(img => (
            <article key={img.id} className="rounded-xl border border-slate-700 bg-slate-900 p-3">
              <img src={img.thumbUrl} alt={img.title} className="w-full h-40 object-cover rounded-lg mb-3" />
              <h4 className="text-sm font-semibold break-words mb-3">{img.title}</h4>
              <label className="label">Autor / instytucja</label>
              <input className="input mb-2 text-sm" value={img.author} onChange={e => updateImage(img.id, 'author', e.target.value)} />
              <label className="label">Licencja / oznaczenie praw</label>
              <input className="input mb-2 text-sm" value={img.license} onChange={e => updateImage(img.id, 'license', e.target.value)} />
              <label className="label">Bezpośredni link do obiektu</label>
              <input className="input mb-2 text-sm" value={img.sourceUrl || ''} onChange={e => updateImage(img.id, 'sourceUrl', e.target.value)} placeholder="Link do skanu / karty archiwalnej" />
              <label className="label">Link do licencji</label>
              <input className="input mb-3 text-sm" value={img.licenseUrl} onChange={e => updateImage(img.id, 'licenseUrl', e.target.value)} placeholder="https://..." />
              <button className="text-xs text-red-400 underline" onClick={() => removeImage(img.id)}>Usuń z projektu</button>
            </article>
          ))}
          {images.length === 0 && <p className="text-sm text-slate-500">Biblioteka jest pusta. Otwórz jedno z archiwów i dodaj pobrane materiały.</p>}
        </div>
      </div>

      <div className="help-box">
        <strong>Ważne przy monetyzacji:</strong> samo pobranie zdjęcia nie oznacza prawa do publikacji. Sprawdź status konkretnego obiektu. Odrzucaj oznaczenia NC (zakaz użytku komercyjnego) i materiały bez jasnego prawa do publikacji. Przy licencji BY podaj autora i źródło; przy BY-SA uwzględnij dodatkowe warunki tej licencji.
      </div>
    </div>
  );
}
