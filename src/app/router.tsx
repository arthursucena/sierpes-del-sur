import { Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import {
  AboutPage,
  CampaignWorkspace,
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

import { AppLayout } from '../components/layout/AppLayout';
import { PublicLayout } from '../components/layout/PublicLayout';
import { MemberSpaceLayout } from '../components/layout/MemberSpaceLayout';
import { AdminRoute } from '../features/auth/components/AdminRoute';
import { ProtectedRoute } from '../features/auth/components/ProtectedRoute';

function withPageSuspense(page: ReactNode) {
  return <Suspense fallback={<p role="status">Cargando página...</p>}>{page}</Suspense>;
}

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          {
            path: '/',
            element: withPageSuspense(<HomePage />),
          },
          {
            path: '/nosotros',
            element: withPageSuspense(<AboutPage />),
          },
          {
            path: '/rosario-juega-rol',
            element: withPageSuspense(<RosarioJuegaRolPage />),
          },
          {
            path: '/eventos',
            element: withPageSuspense(<EventsPage />),
          },
          {
            path: '/eventos/:slug',
            element: withPageSuspense(<EventDetailPage />),
          },
          {
            path: '/mesas',
            element: withPageSuspense(<WeeklyTablesPage />),
          },
          {
            path: '/biblioteca',
            element: withPageSuspense(<LibraryPage />),
          },
          { path: '/merch', element: <Navigate to="/tienda" replace /> },
          {
            path: '/tienda',
            element: withPageSuspense(<MerchandisePage />),
          },
        ],
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <MemberSpaceLayout />,
            children: [
              {
                path: '/mi-perfil',
                element: withPageSuspense(<MemberProfilePage />),
              },
              {
                path: '/mi-legajo',
                element: withPageSuspense(<MemberLegajoPage />),
              },
              {
                path: '/campanas',
                element: withPageSuspense(<CampaignWorkspace />),
              },
              {
                path: '/miembros',
                element: withPageSuspense(<MembersPage />),
              },
              {
                element: <AdminRoute />,
                children: [
                  {
                    path: '/admin',
                    element: withPageSuspense(<AdminPage />),
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        path: '/ingresar',
        element: withPageSuspense(<LoginPage />),
      },
      {
        path: '/registro',
        element: withPageSuspense(<RegisterPage />),
      },
      {
        path: '/verificar-correo',
        element: withPageSuspense(<VerifyEmailPage />),
      },
      {
        path: '*',
        element: withPageSuspense(<NotFoundPage />),
      },
    ],
  },
]);
