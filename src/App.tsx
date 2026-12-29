import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './components/Toast';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Agenda } from './pages/Agenda';
import { Avarias } from './pages/Avarias';
import { Cadastros } from './pages/Cadastros';
import { Desconformidades } from './pages/Desconformidades';
import { RelatorioUso } from './pages/RelatorioUso';
import { Configuracoes } from './pages/Configuracoes';
import { VerAgendamento } from './pages/VerAgendamento';

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/ver/:codigo" element={<VerAgendamento />} />
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/agenda" element={<Agenda />} />
            <Route path="/avarias" element={<Avarias />} />
            <Route path="/cadastros" element={<Cadastros />} />
            <Route path="/desconformidades" element={<Desconformidades />} />
            <Route path="/relatorio-uso" element={<RelatorioUso />} />
            <Route path="/configuracoes" element={<Configuracoes />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
