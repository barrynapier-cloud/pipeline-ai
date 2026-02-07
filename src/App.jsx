import { useState, useMemo } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import Pipeline from './components/Pipeline';
import LeadDetail from './components/LeadDetail';
import AddLeadModal from './components/AddLeadModal';
import { initialLeads } from './data/mockData';

function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeView, setActiveView] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [leads, setLeads] = useState(initialLeads);
  const [selectedLead, setSelectedLead] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Filter leads based on search query
  const filteredLeads = useMemo(() => {
    if (!searchQuery.trim()) return leads;
    const query = searchQuery.toLowerCase();
    return leads.filter(
      (lead) =>
        lead.name.toLowerCase().includes(query) ||
        lead.email.toLowerCase().includes(query) ||
        lead.market.toLowerCase().includes(query) ||
        lead.company?.toLowerCase().includes(query)
    );
  }, [leads, searchQuery]);

  const handleLeadClick = (lead) => {
    setSelectedLead(lead);
  };

  const handleLeadUpdate = (updatedLead) => {
    setLeads((prev) =>
      prev.map((lead) => (lead.id === updatedLead.id ? updatedLead : lead))
    );
    setSelectedLead(updatedLead);
  };

  const handleAddLead = (newLead) => {
    setLeads((prev) => [newLead, ...prev]);
  };

  const handleRefresh = () => {
    // Simulated refresh - could fetch from API here
    console.log('Refreshing data...');
  };

  const renderContent = () => {
    switch (activeView) {
      case 'dashboard':
        return <Dashboard leads={filteredLeads} />;
      case 'pipeline':
        return (
          <Pipeline
            leads={filteredLeads}
            setLeads={setLeads}
            onLeadClick={handleLeadClick}
          />
        );
      case 'leads':
        return (
          <div className="p-6">
            <h1 className="text-2xl font-bold text-white mb-6">All Leads</h1>
            <div className="glass-card rounded-2xl overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/5">
                    <th className="text-left p-4 text-sm font-semibold text-gray-400">Name</th>
                    <th className="text-left p-4 text-sm font-semibold text-gray-400">Company</th>
                    <th className="text-left p-4 text-sm font-semibold text-gray-400">Market</th>
                    <th className="text-left p-4 text-sm font-semibold text-gray-400">Stage</th>
                    <th className="text-left p-4 text-sm font-semibold text-gray-400">Score</th>
                    <th className="text-left p-4 text-sm font-semibold text-gray-400">Capital</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLeads.map((lead) => (
                    <tr
                      key={lead.id}
                      onClick={() => handleLeadClick(lead)}
                      className="border-b border-white/5 hover:bg-white/5 cursor-pointer transition-colors"
                    >
                      <td className="p-4">
                        <div>
                          <p className="text-white font-medium">{lead.name}</p>
                          <p className="text-xs text-gray-500">{lead.email}</p>
                        </div>
                      </td>
                      <td className="p-4 text-gray-300">{lead.company || '-'}</td>
                      <td className="p-4 text-gray-300">{lead.market}</td>
                      <td className="p-4">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-neon-cyan/10 text-neon-cyan capitalize">
                          {lead.stage}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium capitalize
                          ${lead.score === 'hot' ? 'bg-pink-500/20 text-pink-400' :
                            lead.score === 'warm' ? 'bg-orange-500/20 text-orange-400' :
                            'bg-slate-500/20 text-slate-400'}`}>
                          {lead.score}
                        </span>
                      </td>
                      <td className="p-4 text-gray-300">{lead.capitalStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      case 'analytics':
        return (
          <div className="p-6 flex items-center justify-center h-full">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-neon-magenta/10 flex items-center justify-center">
                <span className="text-3xl">📊</span>
              </div>
              <h2 className="text-xl font-bold text-white mb-2">Analytics Coming Soon</h2>
              <p className="text-gray-400">Deep insights into your pipeline performance</p>
            </div>
          </div>
        );
      case 'settings':
        return (
          <div className="p-6 flex items-center justify-center h-full">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-neon-blue/10 flex items-center justify-center">
                <span className="text-3xl">⚙️</span>
              </div>
              <h2 className="text-xl font-bold text-white mb-2">Settings</h2>
              <p className="text-gray-400">Configure your Pipeline AI experience</p>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-onyx-900 grid-pattern">
      {/* Sidebar */}
      <Sidebar
        activeView={activeView}
        setActiveView={setActiveView}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
      />

      {/* Main Content */}
      <main
        className={`transition-all duration-300 ${
          sidebarCollapsed ? 'ml-20' : 'ml-64'
        }`}
      >
        {/* Header */}
        <Header
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onAddLead={() => setShowAddModal(true)}
          onRefresh={handleRefresh}
        />

        {/* Content Area */}
        <div className="h-[calc(100vh-80px)] overflow-auto">
          {renderContent()}
        </div>
      </main>

      {/* Lead Detail Panel */}
      {selectedLead && (
        <LeadDetail
          lead={selectedLead}
          onClose={() => setSelectedLead(null)}
          onUpdate={handleLeadUpdate}
        />
      )}

      {/* Add Lead Modal */}
      {showAddModal && (
        <AddLeadModal
          onClose={() => setShowAddModal(false)}
          onAdd={handleAddLead}
        />
      )}
    </div>
  );
}

export default App;
