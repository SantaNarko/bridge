# Bridge

Ekrano rodymas ir kompiuterio valdymas per internetą. Ta pati programa abiejuose kompiuteriuose:
viename matai ID ir slaptažodį, kitame juos įvedi ir matai bei valdai ekraną (pelė + klaviatūra).

## Atsisiųsti

Žr. [Releases](../../releases): `Bridge-1.0.0-win-x64.zip` (Windows) ir `Bridge-1.0.0-mac-x64.zip` (macOS 10.13 High Sierra ir naujesni).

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
