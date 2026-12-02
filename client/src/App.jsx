import { Link, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Inbox from "./pages/Inbox.jsx";
import Compose from "./pages/Compose.jsx";
import MessageView from "./pages/MessageView.jsx";
import AdminLogs from "./pages/AdminLogs.jsx";

function NotFound() {
  return (
    <main className="page narrow">
      <h1>Page not found</h1>
      <p className="muted">
        That address doesn't exist. <Link to="/">Go to your inbox</Link>.
      </p>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<Inbox />} />
          <Route path="compose" element={<Compose />} />
          <Route path="messages/:id" element={<MessageView />} />

          <Route element={<ProtectedRoute role="admin" />}>
            <Route path="admin" element={<AdminLogs />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
