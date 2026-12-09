import { useState } from 'react'
import { Grid3x3, Power, UserCog } from 'lucide-react'
import { PageHeader, Segmented } from '../../components/ui'
import ModulesTab from './ModulesTab'
import AccessTab from './AccessTab'
import MembersTab from './MembersTab'

export default function AdminPage() {
  const [tab, setTab] = useState('modules')
  return (
    <>
      <PageHeader
        title="Verwaltung"
        description="Module für die Familie schalten, Zugriffe pro Person vergeben und Konten verwalten."
      />
      <Segmented
        className="mb-6 max-w-full overflow-x-auto"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'modules', label: <><Power className="h-4 w-4" /> Module</> },
          { value: 'access', label: <><Grid3x3 className="h-4 w-4" /> Zugriffe</> },
          { value: 'members', label: <><UserCog className="h-4 w-4" /> Mitglieder & Konten</> },
        ]}
      />
      {tab === 'modules' && <ModulesTab />}
      {tab === 'access' && <AccessTab />}
      {tab === 'members' && <MembersTab />}
    </>
  )
}
