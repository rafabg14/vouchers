"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Plus, Download, RefreshCcw } from "lucide-react";

export default function VouchersAdmin() {
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [showModal, setShowModal] = useState(false);
  const [genQtd, setGenQtd] = useState(10);
  const [genPlan, setGenPlan] = useState("1h");
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    fetchVouchers();
  }, []);

  const fetchVouchers = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('vouchers')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    setVouchers(data || []);
    setLoading(false);
  };

  const generateVoucherCode = () => {
    const c = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    return Array.from({length:12}, (_,i) => (i>0&&i%4===0?"-":"")+c[Math.floor(Math.random()*c.length)]).join("");
  };

  const handleGenerate = async () => {
    setGenerating(true);
    const newVouchers = Array.from({ length: genQtd }).map(() => ({
      code: generateVoucherCode(),
      plan: genPlan,
      status: 'gerado'
    }));

    await supabase.from('vouchers').insert(newVouchers);
    
    setGenerating(false);
    setShowModal(false);
    fetchVouchers();
  };

  const handleExportRsc = async () => {
    // Pega apenas os vouchers 'gerado'
    const { data: gerados } = await supabase.from('vouchers').select('*').eq('status', 'gerado');
    
    if (!gerados || gerados.length === 0) {
      alert("Nenhum voucher com status 'gerado' para exportar.");
      return;
    }

    let scriptContent = "# Script de importação MikroTik\n";
    gerados.forEach(v => {
      // Perfil no mikrotik é assumido como 'plano-X'
      scriptContent += `/ip hotspot user add name=${v.code} password=${v.code} profile=plano-${v.plan}\n`;
    });

    // Dispara download
    const blob = new Blob([scriptContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mikrotik_vouchers_${new Date().getTime()}.rsc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // Pergunta se deseja marcar como injetados
    if (confirm("Você importou o script no MikroTik? Se sim, clique em OK para atualizar o status para 'injetado'.")) {
       const ids = gerados.map(g => g.id);
       await supabase.from('vouchers')
          .update({ status: 'injetado', injected_at: new Date().toISOString() })
          .in('id', ids);
       fetchVouchers();
    }
  };

  const statusColors: any = {
    'gerado': 'bg-gray-100 text-gray-700',
    'injetado': 'bg-blue-100 text-blue-700',
    'vendido': 'bg-green-100 text-green-700',
    'utilizado': 'bg-red-100 text-red-700'
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Gerenciar Vouchers</h1>
        <div className="flex gap-3">
          <button onClick={() => fetchVouchers()} className="p-2 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
            <RefreshCcw className="w-5 h-5 text-gray-600" />
          </button>
          <button onClick={handleExportRsc} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl transition-colors font-medium text-sm">
            <Download className="w-4 h-4" />
            Exportar .rsc
          </button>
          <button onClick={() => setShowModal(true)} className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl transition-colors font-medium text-sm">
            <Plus className="w-4 h-4" />
            Gerar Lote
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Carregando vouchers...</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="px-6 py-4">Código</th>
                <th className="px-6 py-4">Plano</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Cliente</th>
                <th className="px-6 py-4 text-right">Data de Venda</th>
              </tr>
            </thead>
            <tbody>
              {vouchers.map(v => (
                <tr key={v.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50">
                  <td className="px-6 py-4 font-mono font-medium text-gray-800">{v.code}</td>
                  <td className="px-6 py-4"><span className="font-semibold text-gray-700">{v.plan}</span></td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-bold ${statusColors[v.status]}`}>
                      {v.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-600">{v.buyer_name || '-'}</td>
                  <td className="px-6 py-4 text-right text-gray-500">{v.sold_at ? new Date(v.sold_at).toLocaleString() : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Gerar Lote */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-2xl w-full max-w-sm shadow-xl">
            <h2 className="text-lg font-bold mb-4">Gerar Novo Lote</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Quantidade</label>
                <input type="number" value={genQtd} onChange={e=>setGenQtd(Number(e.target.value))} className="w-full border rounded-xl px-3 py-2" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Plano</label>
                <select value={genPlan} onChange={e=>setGenPlan(e.target.value)} className="w-full border rounded-xl px-3 py-2">
                  <option value="1h">1 Hora</option>
                  <option value="2h">2 Horas</option>
                  <option value="5h">5 Horas</option>
                  <option value="1d">1 Dia</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button onClick={() => setShowModal(false)} className="px-4 py-2 text-gray-600 font-medium hover:bg-gray-100 rounded-xl">Cancelar</button>
                <button onClick={handleGenerate} disabled={generating} className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl disabled:opacity-50">
                  {generating ? "Gerando..." : "Gerar Vouchers"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
