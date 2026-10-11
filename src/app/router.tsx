import { Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import {
  AboutPage,
  AdminPage,
  EventDetailPage,
  EventsPage,
  HomePage,
  LibraryPage,
  LoginPage,
  MemberProfilePage,
  MemberLegajoPage,
  MembersPage,
  MerchandisePage,
  NotFoundPage,
  RegisterPage,
  RosarioJuegaRolPage,
  VerifyEmailPage,
  WeeklyTablesPage,
} from './lazyPages';


import { PublicLayout } from '../components/layout/PublicLayout';
import { AdminRoute } from '../features/auth/components/AdminRoute';
import { ProtectedRoute } from '../features/auth/components/ProtectedRoute';
















export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <HomePage /> </Suspense> ) },
      { path: '/nosotros', element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <AboutPage /> </Suspense> ) },
      { path: '/rosario-juega-rol', element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <RosarioJuegaRolPage /> </Suspense> ) },
      { path: '/eventos', element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <EventsPage /> </Suspense> ) },
      { path: '/eventos/:slug', element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <EventDetailPage /> </Suspense> ) },
      { path: '/mesas', element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <WeeklyTablesPage /> </Suspense> ) },
      { path: '/biblioteca', element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <LibraryPage /> </Suspense> ) },
      { path: '/merch', element: <Navigate to="/tienda" replace /> },
      { path: '/tienda', element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <MerchandisePage /> </Suspense> ) },
      {
        element: <ProtectedRoute />,
        children: [
          {
            path: '/mi-perfil',
            element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <MemberProfilePage /> </Suspense> ),
          },
          {
            path: '/mi-legajo',
            element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <MemberLegajoPage /> </Suspense> ),
          },
          {
            path: '/miembros',
            element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <MembersPage /> </Suspense> ),
          },
          {
            element: <AdminRoute />,
            children: [
              {
                path: '/admin',
                element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <AdminPage /> </Suspense> ),
              },
            ],
          },
        ],
      },
    ],
  },
  {
    path: '/ingresar',
    element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <LoginPage /> </Suspense> ),
  },
  {
    path: '/registro',
    element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <RegisterPage /> </Suspense> ),
  },
  {
    path: '/verificar-correo',
    element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <VerifyEmailPage /> </Suspense> ),
  },
  {
    path: '*',
    element: ( <Suspense fallback={<p role="status">Cargando página...</p>}> <NotFoundPage /> </Suspense> ),
  },
]);
