import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card';
import { Button } from './components/ui/button';
import { Badge } from './components/ui/badge';
import { Switch } from './components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Progress } from './components/ui/progress';
import { Separator } from './components/ui/separator';
import { 
  Play, 
  Pause, 
  Settings, 
  TrendingUp, 
  Coins, 
  Activity,
  Gift,
  Zap,
  Eye,
  CheckCircle,
  X
} from 'lucide-react';
import './App.css';

const API_BASE_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';

// Cryptocurrency types and their colors
const CRYPTO_TYPES = {
  'BTC': { name: 'Bitcoin', color: 'bg-orange-500', icon: '₿' },
  'ETH': { name: 'Ethereum', color: 'bg-blue-500', icon: 'Ξ' },
  'BNB': { name: 'Binance Coin', color: 'bg-yellow-500', icon: 'BNB' },
  'USDT': { name: 'Tether', color: 'bg-green-500', icon: '₮' },
  'SOL': { name: 'Solana', color: 'bg-purple-500', icon: 'SOL' }
};

// Mock livestream hosts
const HOSTS = ['CryptoKing', 'BlockchainQueen', 'TradeWizard', 'CoinMaster', 'DigitalGuru'];

function App() {
  const [isActive, setIsActive] = useState(false);
  const [rewards, setRewards] = useState([]);
  const [stats, setStats] = useState({ total_rewards: 0, crypto_stats: [], recent_activity: 0 });
  const [logs, setLogs] = useState([]);
  const [config, setConfig] = useState({
    detection_speed: 1000,
    auto_close_delay: 3,
    enabled_cryptos: Object.keys(CRYPTO_TYPES)
  });
  const [activeRewards, setActiveRewards] = useState([]);
  const [simulationRunning, setSimulationRunning] = useState(false);

  // Fetch data from backend
  const fetchRewards = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/rewards`);
      setRewards(response.data.rewards);
    } catch (error) {
      console.error('Error fetching rewards:', error);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/rewards/stats`);
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/logs`);
      setLogs(response.data.logs);
    } catch (error) {
      console.error('Error fetching logs:', error);
    }
  }, []);

  const fetchConfig = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/bot/config`);
      setConfig(response.data);
      setIsActive(response.data.is_active);
    } catch (error) {
      console.error('Error fetching config:', error);
    }
  }, []);

  // Auto-claim reward
  const claimReward = async (rewardData) => {
    try {
      await axios.post(`${API_BASE_URL}/api/rewards/claim`, null, {
        params: {
          crypto_type: rewardData.crypto,
          amount: rewardData.amount,
          host: rewardData.host
        }
      });
      
      // Add success log
      await axios.post(`${API_BASE_URL}/api/logs`, null, {
        params: {
          action: 'auto_claim',
          message: `Auto-claimed ${rewardData.amount} ${rewardData.crypto} from ${rewardData.host}`,
          crypto_type: rewardData.crypto,
          amount: rewardData.amount
        }
      });

      // Refresh data
      fetchRewards();
      fetchStats();
      fetchLogs();
      
      return true;
    } catch (error) {
      console.error('Error claiming reward:', error);
      return false;
    }
  };

  // Generate random reward
  const generateRandomReward = () => {
    const cryptos = config.enabled_cryptos || Object.keys(CRYPTO_TYPES);
    const crypto = cryptos[Math.floor(Math.random() * cryptos.length)];
    const amounts = {
      'BTC': [0.001, 0.005, 0.01, 0.02],
      'ETH': [0.01, 0.05, 0.1, 0.2],
      'BNB': [0.5, 1, 2, 5],
      'USDT': [5, 10, 25, 50],
      'SOL': [0.1, 0.5, 1, 2]
    };
    
    const possibleAmounts = amounts[crypto] || [1, 5, 10];
    const amount = possibleAmounts[Math.floor(Math.random() * possibleAmounts.length)];
    const host = HOSTS[Math.floor(Math.random() * HOSTS.length)];
    
    return {
      id: Date.now() + Math.random(),
      crypto,
      amount,
      host,
      timestamp: Date.now()
    };
  };

  // Simulation effect
  useEffect(() => {
    let interval;
    
    if (simulationRunning && isActive) {
      interval = setInterval(() => {
        // 30% chance to generate a reward every interval
        if (Math.random() < 0.3) {
          const newReward = generateRandomReward();
          setActiveRewards(prev => [...prev, newReward]);
          
          // Auto-claim after detection delay
          setTimeout(() => {
            claimReward(newReward);
            setActiveRewards(prev => prev.filter(r => r.id !== newReward.id));
          }, config.detection_speed || 1000);
        }
      }, 2000); // Check every 2 seconds
    }
    
    return () => clearInterval(interval);
  }, [simulationRunning, isActive, config.detection_speed]);

  // Initial data fetch
  useEffect(() => {
    fetchRewards();
    fetchStats();
    fetchLogs();
    fetchConfig();
  }, [fetchRewards, fetchStats, fetchLogs, fetchConfig]);

  // Toggle bot
  const toggleBot = async () => {
    const newState = !isActive;
    setIsActive(newState);
    
    try {
      await axios.post(`${API_BASE_URL}/api/bot/config`, {
        ...config,
        is_active: newState
      });
      
      await axios.post(`${API_BASE_URL}/api/logs`, null, {
        params: {
          action: newState ? 'bot_started' : 'bot_stopped',
          message: `Bot ${newState ? 'started' : 'stopped'} by user`
        }
      });
      
      fetchLogs();
    } catch (error) {
      console.error('Error updating bot status:', error);
      setIsActive(!newState); // Revert on error
    }
  };

  // Start/stop simulation
  const toggleSimulation = () => {
    setSimulationRunning(!simulationRunning);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Background Image Overlay */}
      <div 
        className="fixed inset-0 opacity-10 bg-cover bg-center"
        style={{
          backgroundImage: 'url(https://images.unsplash.com/photo-1718157582118-f04597eaae56?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1Nzh8MHwxfHNlYXJjaHwyfHxiaW5hbmNlJTIwY3J5cHRvY3VycmVuY3l8ZW58MHx8fHwxNzU1Mjk3NzkzfDA&ixlib=rb-4.1.0&q=85)'
        }}
      />
      
      <div className="relative z-10 container mx-auto px-6 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-2 font-['Playfair_Display']">
            <Coins className="inline-block mr-3 text-yellow-400" />
            Binance Rewards Auto Claimer
          </h1>
          <p className="text-slate-300 text-lg">
            Detecta y reclama automáticamente recompensas en livestreams de Binance
          </p>
        </div>

        {/* Control Panel */}
        <Card className="mb-8 bg-slate-800/50 backdrop-blur-sm border-slate-700">
          <CardHeader>
            <CardTitle className="text-white flex items-center">
              <Settings className="mr-2" />
              Panel de Control
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-2">
                  <Switch 
                    checked={isActive} 
                    onCheckedChange={toggleBot}
                    className="data-[state=checked]:bg-green-500" 
                  />
                  <span className="text-white font-medium">
                    Bot {isActive ? 'Activo' : 'Inactivo'}
                  </span>
                </div>
                <Badge variant={isActive ? "default" : "secondary"} className={isActive ? "bg-green-500" : ""}>
                  {isActive ? <Activity className="w-3 h-3 mr-1" /> : <Pause className="w-3 h-3 mr-1" />}
                  {isActive ? 'EJECUTÁNDOSE' : 'DETENIDO'}
                </Badge>
              </div>
              <div className="flex items-center space-x-2">
                <Button
                  onClick={toggleSimulation}
                  variant={simulationRunning ? "destructive" : "default"}
                  className="flex items-center space-x-2"
                >
                  {simulationRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{simulationRunning ? 'Detener' : 'Iniciar'} Simulación</span>
                </Button>
              </div>
            </div>
            
            {/* Configuration */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-700/50 p-4 rounded-lg">
                <label className="text-white text-sm font-medium mb-2 block">Velocidad de Detección</label>
                <div className="text-slate-300">{config.detection_speed}ms</div>
              </div>
              <div className="bg-slate-700/50 p-4 rounded-lg">
                <label className="text-white text-sm font-medium mb-2 block">Delay de Cierre</label>
                <div className="text-slate-300">{config.auto_close_delay}s</div>
              </div>
              <div className="bg-slate-700/50 p-4 rounded-lg">
                <label className="text-white text-sm font-medium mb-2 block">Cryptos Habilitadas</label>
                <div className="text-slate-300">{config.enabled_cryptos?.length || 0}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Live Simulation Area */}
        <Card className="mb-8 bg-slate-800/50 backdrop-blur-sm border-slate-700 relative overflow-hidden min-h-[400px]">
          <CardHeader>
            <CardTitle className="text-white flex items-center">
              <Eye className="mr-2 text-blue-400" />
              Simulación de Livestream
              {simulationRunning && (
                <Badge className="ml-2 bg-red-500 animate-pulse">
                  EN VIVO
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="relative">
            {/* Livestream Background */}
            <div 
              className="absolute inset-0 opacity-20 bg-cover bg-center rounded-lg"
              style={{
                backgroundImage: 'url(https://images.pexels.com/photos/14354111/pexels-photo-14354111.jpeg)'
              }}
            />
            
            {/* Active Rewards */}
            <div className="relative z-10 min-h-[300px] flex items-center justify-center">
              {activeRewards.length === 0 ? (
                <div className="text-center text-slate-400">
                  <Gift className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg">
                    {simulationRunning ? 'Esperando recompensas...' : 'Inicia la simulación para ver recompensas'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {activeRewards.map(reward => (
                    <div
                      key={reward.id}
                      className="reward-box animate-bounce-in bg-yellow-400 border-4 border-yellow-500 rounded-xl p-6 shadow-2xl max-w-sm mx-auto"
                    >
                      <div className="text-center">
                        <div className="text-2xl font-bold text-black mb-2">
                          {CRYPTO_TYPES[reward.crypto]?.icon} {reward.amount} {reward.crypto}
                        </div>
                        <div className="text-black mb-4">
                          Regalo de {reward.host}
                        </div>
                        <Button
                          className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-6 rounded-lg"
                          onClick={() => {
                            claimReward(reward);
                            setActiveRewards(prev => prev.filter(r => r.id !== reward.id));
                          }}
                        >
                          <Gift className="w-4 h-4 mr-2" />
                          RECLAMAR
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Tabs for different sections */}
        <Tabs defaultValue="stats" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3 bg-slate-800 border-slate-700">
            <TabsTrigger value="stats" className="text-slate-300 data-[state=active]:text-white">
              <TrendingUp className="w-4 h-4 mr-2" />
              Estadísticas
            </TabsTrigger>
            <TabsTrigger value="rewards" className="text-slate-300 data-[state=active]:text-white">
              <Coins className="w-4 h-4 mr-2" />
              Recompensas
            </TabsTrigger>
            <TabsTrigger value="logs" className="text-slate-300 data-[state=active]:text-white">
              <Activity className="w-4 h-4 mr-2" />
              Logs
            </TabsTrigger>
          </TabsList>

          {/* Statistics Tab */}
          <TabsContent value="stats">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              <Card className="bg-slate-800/50 backdrop-blur-sm border-slate-700">
                <CardHeader className="pb-2">
                  <CardTitle className="text-slate-300 text-sm">Total Recompensas</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-white">{stats.total_rewards}</div>
                </CardContent>
              </Card>
              
              <Card className="bg-slate-800/50 backdrop-blur-sm border-slate-700">
                <CardHeader className="pb-2">
                  <CardTitle className="text-slate-300 text-sm">Actividad Reciente</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-green-400">{stats.recent_activity}</div>
                  <p className="text-slate-400 text-sm">Últimas 24h</p>
                </CardContent>
              </Card>
              
              <Card className="bg-slate-800/50 backdrop-blur-sm border-slate-700">
                <CardHeader className="pb-2">
                  <CardTitle className="text-slate-300 text-sm">Tipos de Crypto</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-yellow-400">{stats.crypto_stats.length}</div>
                </CardContent>
              </Card>
            </div>

            {/* Crypto Statistics */}
            <Card className="bg-slate-800/50 backdrop-blur-sm border-slate-700">
              <CardHeader>
                <CardTitle className="text-white">Distribución por Criptomoneda</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {stats.crypto_stats.map(stat => (
                    <div key={stat.crypto} className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className={`w-8 h-8 rounded-full ${CRYPTO_TYPES[stat.crypto]?.color} flex items-center justify-center text-white text-xs font-bold`}>
                          {CRYPTO_TYPES[stat.crypto]?.icon}
                        </div>
                        <div>
                          <div className="text-white font-medium">{CRYPTO_TYPES[stat.crypto]?.name}</div>
                          <div className="text-slate-400 text-sm">{stat.count} recompensas</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-white font-bold">{stat.total_amount}</div>
                        <div className="text-slate-400 text-sm">{stat.crypto}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Rewards Tab */}
          <TabsContent value="rewards">
            <Card className="bg-slate-800/50 backdrop-blur-sm border-slate-700">
              <CardHeader>
                <CardTitle className="text-white">Recompensas Reclamadas</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {rewards.map(reward => (
                    <div key={reward.id} className="flex items-center justify-between p-4 bg-slate-700/50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className={`w-10 h-10 rounded-full ${CRYPTO_TYPES[reward.crypto_type]?.color} flex items-center justify-center text-white font-bold`}>
                          {CRYPTO_TYPES[reward.crypto_type]?.icon}
                        </div>
                        <div>
                          <div className="text-white font-medium">
                            {reward.amount} {reward.crypto_type}
                          </div>
                          <div className="text-slate-400 text-sm">
                            de {reward.livestream_host}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge className="bg-green-500">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Reclamada
                        </Badge>
                        <div className="text-slate-400 text-xs mt-1">
                          {new Date(reward.claimed_at).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ))}
                  {rewards.length === 0 && (
                    <div className="text-center text-slate-400 py-8">
                      <Coins className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No hay recompensas reclamadas aún</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Logs Tab */}
          <TabsContent value="logs">
            <Card className="bg-slate-800/50 backdrop-blur-sm border-slate-700">
              <CardHeader>
                <CardTitle className="text-white">Registro de Actividad</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {logs.map(log => (
                    <div key={log.id} className="flex items-start space-x-3 p-3 bg-slate-700/30 rounded-lg">
                      <div className="mt-1">
                        {log.action === 'auto_claim' && <Zap className="w-4 h-4 text-green-400" />}
                        {log.action === 'bot_started' && <Play className="w-4 h-4 text-blue-400" />}
                        {log.action === 'bot_stopped' && <Pause className="w-4 h-4 text-red-400" />}
                        {log.action === 'config_updated' && <Settings className="w-4 h-4 text-yellow-400" />}
                        {log.action === 'reward_claimed' && <Gift className="w-4 h-4 text-purple-400" />}
                      </div>
                      <div className="flex-1">
                        <div className="text-white text-sm">{log.message}</div>
                        <div className="text-slate-400 text-xs">
                          {new Date(log.timestamp).toLocaleString()}
                        </div>
                      </div>
                      {log.crypto_type && (
                        <Badge variant="outline" className="text-xs">
                          {log.crypto_type}
                        </Badge>
                      )}
                    </div>
                  ))}
                  {logs.length === 0 && (
                    <div className="text-center text-slate-400 py-8">
                      <Activity className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No hay actividad registrada</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

export default App;