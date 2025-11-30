// -----------------------------
//  SERVEUR POUR JEU DE COULEURS
// -----------------------------
const express = require("express");
const app = express();
const http = require("http").createServer(app);
const io = require("socket.io")(http, {
    cors: { origin: "*" }
});

// Servir les fichiers du dossier /public
app.use(express.static("public"));

// Stockage temporaire en mémoire
let parties = {}; // { codePartie: { joueurs: {}, couleurChoisie: null, etat: "attente" } }

// Générer un code de partie simple
function codeAleatoire() {
    return Math.random().toString(36).substring(2, 7).toUpperCase();
}

// Calcul des points selon la distance % fournie
function calculPoints(distance) {
    if (distance <= 1) return 3;
    if (distance <= 5) return 2;
    if (distance <= 10) return 1;
    return 0;
}

io.on("connection", (socket) => {

    // Création d'une partie par Manon
    socket.on("creer_partie", (nomJoueur) => {
        const code = codeAleatoire();
        parties[code] = {
            joueurs: {},
            couleur: null,
            indice: null
        };
        parties[code].joueurs[socket.id] = {
            nom: nomJoueur,
            points: 0
        };

        socket.join(code);
        socket.emit("partie_creee", code);
    });

    // Rejoindre une partie via le code
    socket.on("rejoindre_partie", ({ code, nom }) => {
        if (!parties[code]) {
            socket.emit("erreur", "Partie introuvable");
            return;
        }

        parties[code].joueurs[socket.id] = {
            nom,
            points: 0
        };

        socket.join(code);
        io.to(code).emit("maj_joueurs", Object.values(parties[code].joueurs));
    });

    // Manon choisit une couleur
    socket.on("choisir_couleur", ({ code, couleur }) => {
        if (!parties[code]) return;
        parties[code].couleur = couleur;
    });

    // Manon valide l'indice
    socket.on("valider_indice", ({ code, indice }) => {
        if (!parties[code]) return;

        parties[code].indice = indice;

        // On envoie l'indice à tous les joueurs
        io.to(code).emit("nouvel_indice", indice);
    });

    // Un joueur envoie sa couleur + distance
    socket.on("joueur_propose", ({ code, distance }) => {
        if (!parties[code]) return;

        const points = calculPoints(distance);
        parties[code].joueurs[socket.id].points += points;

        socket.emit("points_gagnes", points);

        // Envoyer le récapitulatif à tous
        io.to(code).emit("recap", parties[code].joueurs);
    });

    // Déconnexion
    socket.on("disconnect", () => {
        for (const code in parties) {
            if (parties[code].joueurs[socket.id]) {
                delete parties[code].joueurs[socket.id];
                io.to(code).emit("maj_joueurs", Object.values(parties[code].joueurs));
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
http.listen(PORT, () => {
    console.log("Serveur actif sur le port " + PORT);
});
