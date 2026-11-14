import React from 'react';
import { CompaniesManagementView } from './views/CompaniesManagementView';

export const metadata = {
  title: 'إدارة الشركات وجهات العمل | Nutrishift Clinic Portal',
  description: 'إدارة الشركات وجهات العمل والفروع لملفات المرضى والتعاقدات المؤسسية',
};

export default function CompaniesSettingsPage() {
  return <CompaniesManagementView />;
}
