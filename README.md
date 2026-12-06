# Bridge

Ekrano rodymas ir kompiuterio valdymas per internetą. Ta pati programa abiejuose kompiuteriuose:
viename matai ID ir slaptažodį, kitame juos įvedi ir matai bei valdai ekraną (pelė + klaviatūra).

## Atsisiųsti

Naujausia versija: [Releases](../../releases/latest)

| Sistema | Failas |
|---|---|
| Windows (diegimas) | `Bridge-Setup-1.0.1.exe` |
| Windows (be diegimo) | `Bridge-1.0.1-portable.exe` |
| Mac su Apple Silicon (M1–M4), macOS 10.15+ | `Bridge-1.0.1-mac-arm64.dmg` |
| Mac su Intel, macOS 10.15+ | `Bridge-1.0.1-mac-x64.dmg` |
| Senesni Mac (High Sierra 10.13, Mojave 10.14) | `Bridge-1.0.1-mac-senesniems-HighSierra.dmg` |

Mac: pirmą kartą paleisk dešiniu pelės mygtuku → **Open** (programa nepasirašyta Apple).
Windows: jei rodo „Windows protected your PC“ → **More info** → **Run anyway**.

## Kaip veikia

- Electron + WebRTC (PeerJS). Vaizdas eina tiesiai tarp kompiuterių, šifruotas.
- Pelė/klaviatūra: [nut-js](https://github.com/nut-tree/nut.js); senesniems Mac (iki macOS 13) – `mac_input.py` per sistemos Python + Quartz.
- Apsauga: atsitiktinis slaptažodis kiekvienam seansui arba fiksuotas (saugomas kaip SHA-256), 5 klaidos iš eilės – 60 s blokavimas.

## Statyti

```bash
npm install
npm start                              # paleisti
npx electron-builder --win dir --x64   # Windows
npx electron-builder --mac zip --x64   # Mac (macOS 10.15+)
```

Senam Mac (10.13/10.14) statyti su `electron@26.6.10`.

## Licencija

MIT
