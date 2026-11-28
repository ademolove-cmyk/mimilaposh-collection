import { useState } from 'react';

export function SizeGuidePage() {
  const [unit, setUnit] = useState<'women_shoes' | 'men_shoes' | 'clothing'>('women_shoes');

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-[#9A7835] font-semibold">
          Atelier Fit Reference
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-[#111111]">
          International Size Guide
        </h1>
        <p className="mt-2 text-sm text-[#524E49]">
          Convert seamlessly between European (EU), UK, US, and centimetre measurements before selecting your size.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['women_shoes', "Women's Footwear"],
            ['men_shoes', "Men's Footwear"],
            ['clothing', 'Clothing & Dresses'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setUnit(key)}
            className={`px-4 py-2 text-xs font-semibold uppercase tracking-wider border ${
              unit === key
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-white text-[#524E49] border-[#D4CEC4]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {unit === 'women_shoes' && (
        <div className="overflow-x-auto border border-[#E5E0D8]">
          <table className="w-full text-sm text-left tabular-nums">
            <thead className="bg-[#FAF9F6] border-b border-[#E5E0D8] text-xs uppercase tracking-wider text-[#524E49]">
              <tr>
                <th className="px-4 py-3">EU</th>
                <th className="px-4 py-3">UK</th>
                <th className="px-4 py-3">US</th>
                <th className="px-4 py-3">Foot Length (cm)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {[
                ['EU 36', 'UK 3', 'US 5.5', '22.8 cm'],
                ['EU 37', 'UK 4', 'US 6.5', '23.5 cm'],
                ['EU 38', 'UK 5', 'US 7.5', '24.1 cm'],
                ['EU 39', 'UK 6', 'US 8.5', '24.8 cm'],
                ['EU 40', 'UK 7', 'US 9.5', '25.5 cm'],
                ['EU 41', 'UK 8', 'US 10.5', '26.2 cm'],
                ['EU 42', 'UK 9', 'US 11.5', '26.8 cm'],
              ].map((row) => (
                <tr key={row[0]}>
                  <td className="px-4 py-3 font-medium">{row[0]}</td>
                  <td className="px-4 py-3">{row[1]}</td>
                  <td className="px-4 py-3">{row[2]}</td>
                  <td className="px-4 py-3 font-mono">{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {unit === 'men_shoes' && (
        <div className="overflow-x-auto border border-[#E5E0D8]">
          <table className="w-full text-sm text-left tabular-nums">
            <thead className="bg-[#FAF9F6] border-b border-[#E5E0D8] text-xs uppercase tracking-wider text-[#524E49]">
              <tr>
                <th className="px-4 py-3">EU</th>
                <th className="px-4 py-3">UK</th>
                <th className="px-4 py-3">US</th>
                <th className="px-4 py-3">Foot Length (cm)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {[
                ['EU 40', 'UK 6', 'US 7', '25.4 cm'],
                ['EU 41', 'UK 7', 'US 8', '26.0 cm'],
                ['EU 42', 'UK 8', 'US 9', '26.7 cm'],
                ['EU 43', 'UK 9', 'US 10', '27.3 cm'],
                ['EU 44', 'UK 10', 'US 11', '28.0 cm'],
                ['EU 45', 'UK 11', 'US 12', '28.7 cm'],
                ['EU 46', 'UK 12', 'US 13', '29.4 cm'],
              ].map((row) => (
                <tr key={row[0]}>
                  <td className="px-4 py-3 font-medium">{row[0]}</td>
                  <td className="px-4 py-3">{row[1]}</td>
                  <td className="px-4 py-3">{row[2]}</td>
                  <td className="px-4 py-3 font-mono">{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {unit === 'clothing' && (
        <div className="overflow-x-auto border border-[#E5E0D8]">
          <table className="w-full text-sm text-left tabular-nums">
            <thead className="bg-[#FAF9F6] border-b border-[#E5E0D8] text-xs uppercase tracking-wider text-[#524E49]">
              <tr>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">UK / NG</th>
                <th className="px-4 py-3">Bust / Chest (cm)</th>
                <th className="px-4 py-3">Waist (cm)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {[
                ['S', 'UK 8', '84 – 88 cm', '66 – 70 cm'],
                ['M', 'UK 10', '90 – 94 cm', '72 – 76 cm'],
                ['L', 'UK 12', '96 – 100 cm', '78 – 82 cm'],
                ['XL', 'UK 14', '102 – 106 cm', '84 – 88 cm'],
              ].map((row) => (
                <tr key={row[0]}>
                  <td className="px-4 py-3 font-medium">{row[0]}</td>
                  <td className="px-4 py-3">{row[1]}</td>
                  <td className="px-4 py-3 font-mono">{row[2]}</td>
                  <td className="px-4 py-3 font-mono">{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
