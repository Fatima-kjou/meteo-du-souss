
// ---------- 1. DONNÉES DE BASE : les 4 villes du Souss ----------
const villes = {
  "Agadir":    { latitude: 30.4278, longitude: -9.5981 },
  "Belfaa":    { latitude: 30.05,   longitude: -9.55 },   
  "Tiznit":    { latitude: 29.6978, longitude: -9.7328 },
  "Taroudant": { latitude: 30.4708, longitude: -8.8778 }
};

// Ville actuelle : on reprend la dernière ville mémorisée, sinon Agadir
let villeActuelle = localStorage.getItem("derniereVille") || "Agadir";
let coordsActuelles = villes[villeActuelle] || villes["Agadir"];


function decodeMeteo(code) {
  if (code === 0) return ["Ensoleillé", "☀️", "ensoleille"];
  if (code === 1 || code === 2) return ["Partiellement nuageux", "⛅", "nuageux"];
  if (code === 3) return ["Couvert", "☁️", "nuageux"];
  if (code === 45 || code === 48) return ["Brouillard", "🌫️", "nuageux"];
  if (code >= 51 && code <= 67) return ["Pluie", "🌧️", "pluie"];
  if (code >= 71 && code <= 77) return ["Neige", "❄️", "nuageux"];
  if (code >= 80 && code <= 82) return ["Averses", "🌧️", "pluie"];
  if (code >= 95) return ["Orage", "⛈️", "pluie"];
  return ["Nuageux", "☁️", "nuageux"];
}

// ---------- 3. AFFICHER ----------
// creerCarte : transforme les données de l'API en HTML
function creerCarte(donnees, nomVille) {
  const [description, icone, fond] = decodeMeteo(donnees.current.weather_code);
  document.body.className = fond; // Bonus : fond qui change selon le temps

  // --- Météo actuelle ---
  let html = `
    <h2>${icone} ${nomVille}</h2>
    <p class="temp">${Math.round(donnees.current.temperature_2m)}°C</p>
    <p>${description} · Humidité : ${donnees.current.relative_humidity_2m}% · Vent : ${donnees.current.wind_speed_10m} km/h</p>
    <h3>Prévisions 5 jours</h3>
    <div class="prev">
  `;

  // --- Liste des prévisions : boucle sur les 5 jours ---
  for (let i = 0; i < donnees.daily.time.length; i++) {
    const [descJour, iconeJour] = decodeMeteo(donnees.daily.weather_code[i]);
    const jour = new Date(donnees.daily.time[i]).toLocaleDateString("fr-FR", { weekday: "short" });
    html += `
      <div class="jour">
        ${iconeJour}<br>
        <b>${jour}</b><br>
        Max : ${Math.round(donnees.daily.temperature_2m_max[i])}°<br>
        Min : ${Math.round(donnees.daily.temperature_2m_min[i])}°<br>
        ${descJour}
      </div>
    `;
  }

  html += `</div>`;
  document.querySelector("#resultat").innerHTML = html;
}

// ---------- 4. LES TROIS ÉTATS + localStorage ----------
// chargerMeteo : fait le fetch et gère les 3 états
async function chargerMeteo(nomVille, latitude, longitude) {
  villeActuelle = nomVille;
  coordsActuelles = { latitude, longitude };

  // On mémorise la dernière ville consultée
  localStorage.setItem("derniereVille", nomVille);

  // On met le bouton actif en bleu
  document.querySelectorAll("[data-ville]").forEach(b => {
    b.classList.toggle("active", b.dataset.ville === nomVille);
  });

  const divResultat = document.querySelector("#resultat");

  // ÉTAT 1 : Chargement
  divResultat.innerHTML = "⏳ Chargement...";

  try {
    // Lien  - Météo actuelle + 5 jours
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&forecast_days=5&timezone=auto`;

    const reponse = await fetch(url);
    if (!reponse.ok) throw new Error("Erreur API");

    const donnees = await reponse.json();

    // ÉTAT 2 : Succès
    creerCarte(donnees, nomVille);

  } catch (erreur) {
    // ÉTAT 3 : Erreur
    console.log(erreur);
    divResultat.innerHTML = `
      <p class="erreur">❌ Erreur de connexion. Vérifie ta connexion et réessaie.</p>
      <button onclick="location.reload()">Réessayer</button>
    `;
  }
}

// ---------- 5. BOUTONS DES 4 VILLES ----------
document.querySelectorAll("[data-ville]").forEach(bouton => {
  bouton.addEventListener("click", () => {
    const nom = bouton.dataset.ville;
    chargerMeteo(nom, villes[nom].latitude, villes[nom].longitude);
  });
});

// ---------- 6. BONUS : RECHERCHE AVEC GÉOCODAGE  ----------
document.querySelector("#btnRecherche").addEventListener("click", async () => {
  const recherche = document.querySelector("#recherche").value.trim();
  if (!recherche) return;

  // - Coordonnées d'une ville
  const rep = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(recherche)}&count=1&language=fr`);
  const data = await rep.json();

  // Si results n'existe pas : ville introuvable
   if (!data.results) {
    document.querySelector("#resultat").innerHTML = `
      <p class="erreur">❌ Ville introuvable</p>
    `;
    return;
  }

  const villeTrouvee = data.results[0]; // results[0].latitude / longitude
  chargerMeteo(villeTrouvee.name, villeTrouvee.latitude, villeTrouvee.longitude);
});

// ---------- 7.  VILLES FAVORITES ----------
// afficherFavoris : montre les favoris choisis par l'utilisateur
function afficherFavoris() {
  const favoris = JSON.parse(localStorage.getItem("favoris") || "[]");
  const divFavoris = document.querySelector("#favoris");

  if (favoris.length === 0) {
    divFavoris.innerHTML = "";
    return;
  }

  divFavoris.innerHTML = "Mes favoris : " + favoris.map((f, i) =>
    `<button data-fav="${i}">⭐ ${f.nom}</button>`
  ).join("");

  divFavoris.querySelectorAll("[data-fav]").forEach(bouton => {
    bouton.addEventListener("click", () => {
      const f = favoris[bouton.dataset.fav];
      chargerMeteo(f.nom, f.lat, f.lon);
    });
  });
}

// Bouton ⭐ Ajouter aux favoris : ajoute la ville actuelle, choisie par l'utilisateur
document.querySelector("#btnFav").addEventListener("click", () => {
  const favoris = JSON.parse(localStorage.getItem("favoris") || "[]");
  if (!favoris.find(f => f.nom === villeActuelle)) {
    favoris.push({ nom: villeActuelle, lat: coordsActuelles.latitude, lon: coordsActuelles.longitude });
    localStorage.setItem("favoris", JSON.stringify(favoris));
    afficherFavoris();
    alert("Ajoutée aux favoris : " + villeActuelle);
  } else {
    alert("Déjà dans les favoris !");
  }
});
function afficherFavoris() {
  const div = document.getElementById("favoris");
  if (!div) return;
  div.innerHTML = "";
  const favoris = JSON.parse(localStorage.getItem("favoris") || "[]");
  favoris.forEach(f => {
    const btn = document.createElement("button");
    btn.textContent = "⭐ " +  f.nom;
    btn.style.background = "#ffeaa7";
    btn.style.border = "none";
    btn.style.padding = "7px 14px";
    btn.style.borderRadius = "50px";
    btn.style.fontWeight = "600";
    btn.style.cursor = "pointer";
    btn.style.margin = "3px";
    btn.onclick = () => {
      let favs = JSON.parse(localStorage.getItem("favoris") || "[]");
      favs = favs.filter(item => item.nom !== f.nom);
      localStorage.setItem("favoris", JSON.stringify(favs));
      afficherFavoris();
    };
    div.appendChild(btn);
  });
}
afficherFavoris();

// ---------- 8. DÉMARRAGE ----------
// Au démarrage : on affiche la dernière ville mémorisée
afficherFavoris();
chargerMeteo(villeActuelle, coordsActuelles.latitude, coordsActuelles.longitude);