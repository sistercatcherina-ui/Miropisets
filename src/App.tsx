import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/Toast';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectPage } from './pages/ProjectPage';
import { BoardPage } from './pages/BoardPage';
import { CardsPage } from './pages/CardsPage';
import { CardPage } from './pages/CardPage';
import { SettingsPage } from './pages/SettingsPage';
import { BookPage } from './pages/BookPage';
import { InstallPage } from './pages/InstallPage';
import { LibraryPage } from './pages/LibraryPage';
import { GuidePage } from './pages/GuidePage';
import { PwaWatcher } from './PwaWatcher';

// HashRouter: адреса вида …/Miropisets/#/project/123 — так страницы
// открываются на GitHub Pages без настройки сервера.
export function App() {
  return (
    <ToastProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<ProjectsPage />} />
          <Route path="/project/:id" element={<ProjectPage />} />
          <Route path="/project/:id/board/:boardId" element={<BoardPage />} />
          <Route path="/project/:id/cards" element={<CardsPage />} />
          <Route path="/project/:id/card/:cardId" element={<CardPage />} />
          <Route path="/project/:id/book/:bookId" element={<BookPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/library/:guideId" element={<GuidePage />} />
          <Route path="/install" element={<InstallPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
      <PwaWatcher />
    </ToastProvider>
  );
}
