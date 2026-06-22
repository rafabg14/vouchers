"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Search } from "lucide-react";

export default function ClientesAdmin() {
  const [sales, setSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchSales();
  }, [search]);

  const fetchSales = async () => {
    setLoading(true);
    let query = supabase.from('sales').select('*').order('created_at', { ascending: false }).limit(50);
    
    if (search) {
      query = query.or(`customer_name.ilike.%${search}%,customer_cpf.ilike.%${search}%`);
    }

    const { data } = await query;
    setSales(data || []);
    setLoading(false);
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Clientes & Vendas</h1>
        <div className="relative">
          <Search className="w-5 h-5 absolute left-3 top-2.5 text-gray-400" />
          <input 
            type="text" 
            placeholder="Buscar por nome ou CPF..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:border-green-500 w-64"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Buscando clientes...</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="px-6 py-4">Data</th>
                <th className="px-6 py-4">Nome</th>
                <th className="px-6 py-4">CPF</th>
                <th className="px-6 py-4">Plano</th>
                <th className="px-6 py-4">Voucher Emitido</th>
                <th className="px-6 py-4 text-right">Valor</th>
              </tr>
            </thead>
            <tbody>
              {sales.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-gray-400">Nenhum cliente encontrado.</td></tr>
              ) : (
                sales.map(s => (
                  <tr key={s.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 cursor-pointer">
                    <td className="px-6 py-4 text-gray-500">{new Date(s.created_at).toLocaleString()}</td>
                    <td className="px-6 py-4 font-bold text-gray-800">{s.customer_name}</td>
                    <td className="px-6 py-4 font-mono text-gray-600">{s.customer_cpf}</td>
                    <td className="px-6 py-4"><span className="bg-green-100 text-green-700 px-2 py-1 rounded font-semibold">{s.plan}</span></td>
                    <td className="px-6 py-4 font-mono text-gray-600">{s.voucher_code}</td>
                    <td className="px-6 py-4 text-right font-bold text-gray-800">R$ {Number(s.amount).toFixed(2)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
