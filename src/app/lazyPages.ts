import { lazy } from 'react';

export const AboutPage = lazy(() =>
  import('../pages/AboutPage').then((module) => ({ default: module.AboutPage })),
);
export const AdminPage = lazy(() =>
  import('../pages/AdminPage').then((module) => ({ default: module.AdminPage })),
);
export const EventDetailPage = lazy(() =>
  import('../pages/EventDetailPage').then((module) => ({ default: module.EventDetailPage })),
);
export const EventsPage = lazy(() =>
  import('../pages/EventsPage').then((module) => ({ default: module.EventsPage })),
);
export const HomePage = lazy(() =>
  import('../pages/HomePage').then((module) => ({ default: module.HomePage })),
);
export const LibraryPage = lazy(() =>
  import('../pages/LibraryPage').then((module) => ({ default: module.LibraryPage })),
);
export const LoginPage = lazy(() =>
  import('../pages/LoginPage').then((module) => ({ default: module.LoginPage })),
);
export const MemberProfilePage = lazy(() =>
  import('../pages/MemberProfilePage').then((module) => ({ default: module.MemberProfilePage })),
);
export const MemberLegajoPage = lazy(() =>
  import('../pages/MemberLegajoPage').then((module) => ({ default: module.MemberLegajoPage })),
);
export const MembersPage = lazy(() =>
  import('../pages/MembersPage').then((module) => ({ default: module.MembersPage })),
);
export const MerchandisePage = lazy(() =>
  import('../pages/MerchandisePage').then((module) => ({ default: module.MerchandisePage })),
);
export const NotFoundPage = lazy(() =>
  import('../pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })),
);
export const RegisterPage = lazy(() =>
  import('../pages/RegisterPage').then((module) => ({ default: module.RegisterPage })),
);
export const RosarioJuegaRolPage = lazy(() =>
  import('../pages/RosarioJuegaRolPage').then((module) => ({
    default: module.RosarioJuegaRolPage,
  })),
);
export const VerifyEmailPage = lazy(() =>
  import('../pages/VerifyEmailPage').then((module) => ({ default: module.VerifyEmailPage })),
);
export const WeeklyTablesPage = lazy(() =>
  import('../pages/WeeklyTablesPage').then((module) => ({ default: module.WeeklyTablesPage })),
);

export const CampaignWorkspace = lazy(() =>
  import('../features/campaigns/CampaignWorkspace').then((module) => ({
    default: module.CampaignWorkspace,
  })),
);
