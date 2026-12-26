import { useState } from 'react';
import type { AppData, ImageData } from '../types';

export default function Step4Images({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const [query, setQuery] = useState(data.project.topic?.city || '');
  const [images, setImages] = useState<ImageData[]>(data.project.images);
  const [loading, setLoading] = useState(false);
  const ALLOWED = ['Public domain', 'CC0', 'CC BY', 'CC BY-SA'];

  const search = async () => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrnamespace=6&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=320&format=json&origin=*`);
      const json = await res.json();
      const pages = json.query?.pages || {};
      const found: ImageData[] = [];
      for (const key of Object.keys(pages)) {
        const p: any = pages[key];
        const ii = p.imageinfo?.[0] || {};
        const lic = (ii.extmetadata?.LicenseShortName || {}).value || '';
        const artist = (ii.extmetadata?.Artist || {}).value || 'Nieznany';
        if (!ALLOWED.some(l => lic.includes(l))) continue;
        found.push({ id: Date.now().toString()+Math.random(), url: ii.url||'', thumbUrl: ii.thumburl||ii.url||'', title: p.title||'', author: artist, license: lic, licenseUrl: ii.extmetadata?.LicenseUrl?.value||'https://creativecommons.org/publicdomain/zero/1.0/', source: 'wikimedia', downloaded: false });
        if (found.length >= 6) break;
      }
      setImages(found);
    } catch { alert('Błąd wyszukiwania obrazów.'); }
    finally { setLoading(false); }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    const next = { ...data };
    next.project.images = [...images, { id: Date.now().toString(), url: URL.createObjectURL(file), thumbUrl: URL.createObjectURL(file), title: file.name, author: 'Użytkownik', license: 'Własne', licenseUrl: '', source: 'upload', downloaded: true }];
    setImages(next.project.images); onUpdate(next);
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-semibold mb-3">4. Zdjęcia do roli</h3>
        <p className="text-sm text-slate-400 mb-4">Wyszukaj obrazy w Wikimedia Commons (domeny publiczne, CC0, CC BY, CC BY-SA). Maksymalnie 6 zdjęć.</p>
        <div className="flex gap-2 mb-4">
          <input className="input flex-1" value={query} onChange={e => setQuery(e.target.value)} placeholder="np. Zamek Królewski Kraków" />
          <button className="btn-primary px-6" onClick={search} disabled={loading}>{loading ? 'Szukam…' : 'Szukaj'}</button>
        </div>
        <div className="flex gap-2 items-end mb-4">
          <label className="label">Wgraj własne zdjęcie:</label>
          <input type="file" accept="image/*" onChange={handleFile} className="input" />
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-semibold mb-3">Wybrane zdjęcia ({images.length}/6)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {images.map(img => (
            <div key={img.id} className="bg-slate-900 border border-slate-700 rounded-xl p-3">
              <img src={img.thumbUrl} alt={img.title} className="w-full h-32 object-cover rounded-lg mb-2" />
              <h4 className="text-sm font-semibold mb-1">{img.title}</h4>
              <p className="text-xs text-slate-400 mb-1">Autor: {img.author}</p>
              <p className="text-xs text-cyan-300 mb-2">Licencja: {img.license}</p>
            </div>
          ))}
          {images.length < 6 && (
            <div className="bg-slate-900/50 border border-slate-700 dashed rounded-xl p-3 flex flex-col items-center justify-center h-32 cursor-pointer" onClick={() => document.getElementById('file-input')?.click()}>
              <span className="text-slate-500 text-sm">Dodaj więcej</span>
              <input id="file-input" type="file" accept="image/*" onChange={handleFile} className="hidden" />
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-semibold mb-3">Dodatkowe źródła</h3>
        <div className="space-y-3">
          <div>
            <a href={`https://polona.pl/search/?query=${encodeURIComponent(query)}`} target="_blank" rel="noopener noreferrer" className="open-tab-btn w-full">Otwórz Polonę</a>
            <p className="text-xs text-slate-500 mt-1">Pobierz zdjęcie, sprawdź licencję, dodaj powyżej.</p>
          </div>
          <div>
            <a href="https://www.szukajwarchiwach.gov.pl/" target="_blank" rel="noopener noreferrer" className="open-tab-btn w-full">Otwórz Szukaj w Archiwach</a>
            <p className="text-xs text-slate-500 mt-1">Wyszukaj zdjęcia z archiwów, sprawdź licencję.</p>
          </div>
        </div>
      </div>

      {images.length >= 6 && (
        <div className="bg-green-900/20 border border-green-700 rounded-xl p-4">
          <p className="text-sm text-green-200">✓ Masz 6 zdjęć. Przejdź do kroku 5 – głos.</p>
        </div>
      )}
    </div>
  );
}