import { useState, useEffect } from 'react';
import { useAuth, canAccess } from './contexts/AuthContext';
import Sidebar from './components/Sidebar';
import LoginPage from './pages/LoginPage';
import AccueilPage from './pages/AccueilPage';
import CamionsPage from './pages/CamionsPage';
import ChauffeursPage from './pages/ChauffeursPage';
import MotoboysPage from './pages/MotoboysPage';
import AffectationsPage from './pages/AffectationsPage';
import CataloguePiecesPage from './pages/CataloguePiecesPage';
import CataloguePannesPage from './pages/CataloguePannesPage';
import PartenairesPage from './pages/PartenairesPage';
import TypesToursPage from './pages/TypesToursPage';
import JourneePage from './pages/JourneePage';
import JourneeDetailPage from './pages/JourneeDetailPage';
import KilometragePage from './pages/KilometragePage';
import MoisPage from './pages/MoisPage';
import RapportMensuelPage from './pages/RapportMensuelPage';
import RapportAnnuelPage from './pages/RapportAnnuelPage';
import DashboardPage from './pages/DashboardPage';
import ImportPage from './pages/ImportPage';
import ParametresPage from './pages/ParametresPage';
import PneusPage from './pages/PneusPage';
import StockPage from './pages/StockPage';
import CategoriesDepensesPage from './pages/CategoriesDepensesPage';
import VersementsFiltrePage from './pages/VersementsFiltrePage';

export default function App() {
  const { user, chargement } = useAuth();
  const [page, setPage] = useState('accueil');
  const [journeeContext, setJourneeContext] = useState(null);

  // Si l'utilisateur n'est plus direction (changement de compte), basculer vers accueil
  useEffect(() => {
    if (user && !canAccess(user, page)) setPage('accueil');
  }, [user, page]);

  if (chargement) {
    return (
      <div className="login-page">
        <div className="loader">Chargement…</div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  function naviguer(nouvellePage) {
    if (!canAccess(user, nouvellePage)) return;
    setPage(nouvellePage);
    setJourneeContext(null);
  }

  function ouvrirDetail(context) {
    setJourneeContext(context);
    setPage('journee');
  }

  return (
    <div className="app">
      <Sidebar current={page} onChange={naviguer} />
      <main className="main-area">
        {page === 'accueil' && <AccueilPage onNavigate={naviguer} />}
        {page === 'camions' && <CamionsPage />}
        {page === 'chauffeurs' && <ChauffeursPage />}
        {page === 'motoboys' && <MotoboysPage />}
        {page === 'affectations' && <AffectationsPage />}
        {page === 'pneus' && <PneusPage />}
        {page === 'stock' && <StockPage />}
        {page === 'categories-depenses' && <CategoriesDepensesPage />}
        {page === 'versements-camion' && <VersementsFiltrePage />}
        {page === 'pieces' && <CataloguePiecesPage />}
        {page === 'pannes' && <CataloguePannesPage />}
        {page === 'partenaires' && <PartenairesPage />}
        {page === 'types-tours' && <TypesToursPage />}
        {page === 'journee' && (
          journeeContext ? (
            <JourneeDetailPage
              camion_id={journeeContext.camion_id}
              date={journeeContext.date}
              onRetour={() => setJourneeContext(null)}
            />
          ) : (
            <JourneePage onOuvrirDetail={setJourneeContext} />
          )
        )}
        {page === 'mois' && <MoisPage onOuvrirDetail={ouvrirDetail} />}
        {page === 'kilometrage' && canAccess(user, 'kilometrage') && <KilometragePage />}
        {page === 'rapport-mensuel' && canAccess(user, 'rapport-mensuel') && <RapportMensuelPage />}
        {page === 'rapport-annuel' && canAccess(user, 'rapport-annuel') && <RapportAnnuelPage />}
        {page === 'dashboard' && canAccess(user, 'dashboard') && <DashboardPage />}
        {page === 'import' && canAccess(user, 'import') && <ImportPage />}
        {page === 'parametres' && <ParametresPage />}
      </main>
    </div>
  );
}
