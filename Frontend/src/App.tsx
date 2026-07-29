import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import DashboardPage from './pages/DashboardPage';
import OAuth2CallbackPage from './pages/OAuth2CallbackPage';
import InvitationsPage from './pages/InvitationsPage';
import WorkspacePage from './pages/WorkspacePage';
import DocumentPage from './pages/DocumentPage';

function App() {
  return (
    <Router>
      <div className="App">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/invitations" element={<InvitationsPage />} />
          <Route path="/workspace/:id" element={<WorkspacePage />} />
          <Route path="/workspace/:workspaceId/document/:documentId" element={<DocumentPage />} />
          <Route path="/oauth2/callback" element={<OAuth2CallbackPage />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;