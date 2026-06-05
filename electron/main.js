// ============================================================
// CAPITAINE EXPRESS - Application de bureau (Electron)
//
// Demarre le serveur Express en interne, puis ouvre une fenetre
// qui affiche l'appli. La base de donnees est stockee dans le
// dossier utilisateur (modifiable, conserve entre les mises a jour).
// ============================================================

const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('path');
const http = require('http');

const PORT = process.env.PORT || 3001;
let mainWindow = null;

// 1) Configuration de l'environnement AVANT de charger le serveur
process.env.NODE_ENV = 'production';
process.env.PORT = String(PORT);
process.env.HOST = '0.0.0.0'; // accessible aussi depuis les telephones sur le meme WiFi
// La base de donnees va dans le dossier de donnees utilisateur (modifiable)
process.env.CAPITAINE_DATA_DIR = path.join(app.getPath('userData'), 'data');

// 2) Demarrage du serveur Express en interne
function demarrerServeur() {
  try {
    // Le serveur se lance tout seul au require (app.listen a la fin de index.js)
    require(path.join(__dirname, '..', 'server', 'index.js'));
  } catch (err) {
    dialog.showErrorBox(
      'Erreur au démarrage',
      "Le serveur n'a pas pu démarrer :\n\n" + err.message
    );
    app.quit();
  }
}

// 3) Attente que le serveur reponde avant d'ouvrir la fenetre
function attendreServeur(callback, essais = 0) {
  http
    .get(`http://localhost:${PORT}/api/health`, (res) => {
      if (res.statusCode === 200) callback();
      else reessayer(callback, essais);
    })
    .on('error', () => reessayer(callback, essais));
}

function reessayer(callback, essais) {
  if (essais > 100) {
    dialog.showErrorBox('Erreur', "Le serveur ne répond pas. Réessayez de lancer l'application.");
    app.quit();
    return;
  }
  setTimeout(() => attendreServeur(callback, essais + 1), 150);
}

function creerFenetre() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: 'Capitaine Express',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#f7f6f3',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadURL(`http://localhost:${PORT}`);

  // Les liens externes s'ouvrent dans le navigateur, pas dans l'appli
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

// Menu simplifie en francais
function creerMenu() {
  const template = [
    {
      label: 'Fichier',
      submenu: [
        { label: 'Recharger', accelerator: 'CmdOrCtrl+R', click: () => mainWindow && mainWindow.reload() },
        { type: 'separator' },
        { label: 'Quitter', accelerator: 'CmdOrCtrl+Q', role: 'quit' },
      ],
    },
    {
      label: 'Édition',
      submenu: [
        { label: 'Annuler', role: 'undo' },
        { label: 'Rétablir', role: 'redo' },
        { type: 'separator' },
        { label: 'Couper', role: 'cut' },
        { label: 'Copier', role: 'copy' },
        { label: 'Coller', role: 'paste' },
      ],
    },
    {
      label: 'Affichage',
      submenu: [
        { label: 'Zoom +', role: 'zoomIn' },
        { label: 'Zoom -', role: 'zoomOut' },
        { label: 'Zoom normal', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'Plein écran', role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Aide',
      submenu: [
        {
          label: 'À propos',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'À propos',
              message: 'Capitaine Express',
              detail: 'Plateforme de gestion de la flotte.\nLes données sont enregistrées localement sur cet ordinateur.',
            });
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  demarrerServeur();
  attendreServeur(() => {
    creerFenetre();
    creerMenu();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && mainWindow === null) creerFenetre();
  });
});

app.on('window-all-closed', () => {
  // Sur Windows/Linux on quitte quand toutes les fenetres sont fermees
  if (process.platform !== 'darwin') app.quit();
});
