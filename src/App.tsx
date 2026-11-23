import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { DataProvider } from './context/DataContext'
import { ReaderProvider } from './context/ReaderContext'
import { Laboratorio } from './pages/Laboratorio'
import { ReportesSGC } from './pages/ReportesSGC'
import { MetricasModelos } from './pages/MetricasModelos'
import { Anticipacion } from './pages/Anticipacion'
import { PronosticoActual } from './pages/PronosticoActual'
import { CargaIncidentes } from './pages/CargaIncidentes'
import { AdminLayout, PublicLayout } from './components/Layouts'
import { BlogPage, BlogPostPage, HomePage, NotFoundPage } from './pages/PublicPages'
import { AdminBlogPage, CommentsAdminPage, AdminDashboard, BlogEditorPage, CardsPage, CategoriesPage, ContentEditorPage, IncidentsPage, LoginPage, ProtectedRoute, RunbookPage, SettingsPage, SgcDashboardPage } from './pages/AdminPages'

export default function App() {
  return <DataProvider><ReaderProvider><BrowserRouter><Routes>
    <Route element={<PublicLayout />}>
      <Route path="/" element={<HomePage />} />
      <Route path="/blog" element={<BlogPage />} />
      <Route path="/blog/:slug" element={<BlogPostPage />} />
    </Route>
    <Route path="/admin/login" element={<LoginPage />} />
    <Route path="/admin" element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
      <Route index element={<AdminDashboard />} />
      <Route path="contenido" element={<ContentEditorPage />} />
      <Route path="blog" element={<AdminBlogPage />} />
      <Route path="blog/nuevo" element={<BlogEditorPage />} />
      <Route path="blog/:id/editar" element={<BlogEditorPage />} />
      <Route path="categorias" element={<CategoriesPage />} />
      <Route path="comentarios" element={<CommentsAdminPage />} />
      <Route path="sgc" element={<div className="space-y-6"><SgcDashboardPage /><PronosticoActual /><Anticipacion /><MetricasModelos /><ReportesSGC /></div>} />
      <Route path="analisis" element={<Laboratorio />} />
      <Route path="carga" element={<CargaIncidentes />} />
      <Route path="incidentes" element={<IncidentsPage />} />
      <Route path="tarjetas" element={<CardsPage />} />
      <Route path="runbook" element={<RunbookPage />} />
      <Route path="configuracion" element={<SettingsPage />} />
    </Route>
    <Route path="*" element={<PublicLayout />}><Route path="*" element={<NotFoundPage />} /></Route>
  </Routes></BrowserRouter><Toaster richColors position="top-right" /></ReaderProvider></DataProvider>
}
