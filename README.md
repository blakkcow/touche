# Touche

Carnet de pêche sur iPhone : carte GPS, circuits guidés, endroits marqués (texte, note vocale, photo), prises et météo.

Web app sans étape de build, servie par GitHub Pages : https://blakkcow.github.io/touche/

Dans Safari : Partager > Sur l'écran d'accueil.

- Les données restent sur le téléphone (IndexedDB). Sauvegarde : Journal > Exporter.
- À chaque modification des fichiers, augmenter le numéro de `APP` dans `sw.js` et `VERSION` dans `app.js`, sinon les téléphones gardent l'ancienne version.
- Test en local : `python3 -m http.server`, puis http://localhost:8000

Cartes : IGN Géoplateforme, OpenStreetMap. Fonds marins : EMODnet Bathymetry (CC BY 4.0).
Lacs (`lacs/`) : OFB, Bathymétrie plans d'eau (2023-08-01) ; IGN, BD TOPO et RGE ALTI ; Licence Ouverte 2.0, données modifiées, via submersion-bathymetry-pack v0. Relevés de 2002 à 2013, pas pour la navigation. Météo : Open-Meteo. Carte interactive : Leaflet 1.9.4 (BSD-2-Clause). QR code : qrcode-generator 1.4.4 (MIT).
