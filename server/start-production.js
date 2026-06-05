// ============================================================
// CAPITAINE EXPRESS - Demarrage en mode production
// Sert l'application compilee (dist/) + l'API sur le meme port.
// Evite la dependance cross-env : on fixe NODE_ENV ici.
// ============================================================

process.env.NODE_ENV = 'production';
if (!process.env.PORT) process.env.PORT = '3001';

require('./index.js');
