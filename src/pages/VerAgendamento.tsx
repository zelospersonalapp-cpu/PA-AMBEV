import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatDateBR, getAgendamentoStatusConfig } from '../lib/formatters';
import { AVISO_DEVOLUCAO, AVISO_PRAZO, DEVERES_PTA } from '../data/deveresPta';
import type { StatusAgendamento } from '../types';

interface AgendamentoPublico {
  situacao: 'ok' | 'expirado' | 'invalido';
  data_inicio: string;
  data_fim: string;
  status: StatusAgendamento;
  patrimonio: string | null;
  modelo: string | null;
  tipo: string | null;
  ug: string | null;
  setor_linha: string | null;
  ponto_ref: string | null;
  solicitante?: string | null;
  agendado_por?: string | null;
}

const Aviso: React.FC<{ titulo: string; texto: string; children?: React.ReactNode }> = ({ titulo, texto, children }) => (
  <div className="py-16 text-center">
    <h1 className="text-base font-bold text-[#1B2A4A]">{titulo}</h1>
    <p className="text-xs text-gray-600 mt-1">{texto}</p>
    {children}
  </div>
);

const MENSAGEM_STATUS: Record<StatusAgendamento, string> = {
  agendado: 'Seu agendamento foi efetuado com sucesso!',
  liberado: 'Sua PTA foi liberada para retirada.',
  retirado: 'PTA retirada. Fique atento à data da devolução.',
  em_uso: 'PTA em uso. Fique atento à data da devolução.',
  concluido: 'PTA devolvida. Agendamento concluído.',
  cancelado: 'Agendamento cancelado. Não retire a PTA sem falar com o Facilities.',
};

/** "ARTICULADA 02" -> "PTA Articulada 02" */
function nomePta(patrimonio: string | null): string {
  const nome = (patrimonio || '')
    .trim()
    .replace(/^PTA\b[\s-]*/i, '')
    .toLowerCase()
    .replace(/(^|\s)(?!d[aeo]s?\s)(\p{L})/gu, (_, espaco, letra) => espaco + letra.toUpperCase());
  return nome ? `PTA ${nome}` : 'PTA';
}

/** Página pública, somente leitura. Fica fora do Layout: sem menu e sem ações. */
export const VerAgendamento: React.FC = () => {
  const { codigo } = useParams();
  const [dados, setDados] = useState<AgendamentoPublico | null>(null);
  const [falhou, setFalhou] = useState(false);

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.rpc('ver_agendamento', { p_codigo: codigo || '' });
    if (error || !data) {
      setFalhou(true);
      return;
    }
    setFalhou(false);
    setDados(data as AgendamentoPublico);
  }, [codigo]);

  useEffect(() => {
    document.title = 'Agendamento de PTA | AmBev Facilities';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    carregar();
    // Ao voltar para a aba, busca o status mais recente
    const aoVoltar = () => { if (document.visibilityState === 'visible') carregar(); };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar);
      meta.remove();
    };
  }, [carregar]);

  const status = dados?.situacao === 'ok' ? getAgendamentoStatusConfig(dados.status) : null;
  const cancelado = dados?.status === 'cancelado';
  const local = [dados?.ug, dados?.setor_linha, dados?.ponto_ref].filter(Boolean).join(' · ');

  return (
    <div className="min-h-screen bg-white text-[#1A1A1A] font-sans antialiased">
      <main className="max-w-md mx-auto px-5 py-4">
        <div className="flex items-center gap-3">
          {/* A logo é branca; brightness-0 a deixa preta sobre o fundo branco */}
          <img src="/logo-facilities-crj.png" alt="Facilities CRJ" className="w-[68px] h-[68px] shrink-0 brightness-0" />
          <div>
            <p className="text-base font-bold leading-snug text-balance text-[#1B2A4A]">Sistema de Agendamento de PTA</p>
            <p className="text-xs text-gray-600 mt-0.5">Central de Inteligência Facilities</p>
          </div>
        </div>

        {!dados && !falhou && (
          <div className="py-20 flex justify-center text-gray-400" role="status" aria-label="Carregando">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        )}

        {!dados && falhou && (
          <Aviso titulo="Não foi possível carregar" texto="Verifique sua conexão e tente de novo.">
            <button type="button" onClick={carregar} className="mt-4 px-4 py-2.5 rounded-lg bg-[#1B2A4A] text-white text-xs font-semibold">
              Tentar de novo
            </button>
          </Aviso>
        )}

        {dados?.situacao === 'invalido' && (
          <Aviso titulo="Link indisponível" texto="Este link não existe ou foi desativado. Peça um novo ao Facilities." />
        )}

        {dados?.situacao === 'expirado' && (
          <Aviso titulo="Este link expirou" texto="A data do seu agendamento já passou. Para um novo agendamento, fale com o Facilities." />
        )}

        {dados?.situacao === 'ok' && status && (
          <>
            <div className="mt-4 flex items-center justify-between gap-3">
              <h1 className="min-w-0 text-lg font-bold leading-tight text-[#1B2A4A] break-words">{nomePta(dados.patrimonio)}</h1>
              <span className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${status.bg}`}>{status.label}</span>
            </div>

            <p className={`mt-1.5 text-sm font-semibold ${cancelado ? 'text-rose-700' : 'text-emerald-700'}`}>
              {MENSAGEM_STATUS[dados.status] || MENSAGEM_STATUS.agendado}
            </p>

            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px] leading-snug">
              <div>
                <dt className="text-[11px] text-gray-500">Data da retirada</dt>
                <dd className={`font-semibold tabular-nums ${cancelado ? 'line-through text-gray-400' : ''}`}>{formatDateBR(dados.data_inicio)}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-gray-500">Data da devolução</dt>
                <dd className={`font-semibold tabular-nums ${cancelado ? 'line-through text-gray-400' : ''}`}>{formatDateBR(dados.data_fim)}</dd>
              </div>
              {dados.solicitante && (
                <div>
                  <dt className="text-[11px] text-gray-500">Solicitante</dt>
                  <dd className="font-medium break-words">{dados.solicitante}</dd>
                </div>
              )}
              {dados.agendado_por && (
                <div>
                  <dt className="text-[11px] text-gray-500">Agendado por</dt>
                  <dd className="font-medium break-words">{dados.agendado_por}</dd>
                </div>
              )}
              {local && (
                <div className="col-span-2">
                  <dt className="text-[11px] text-gray-500">Local</dt>
                  <dd className="font-medium break-words">{local}</dd>
                </div>
              )}
            </dl>

            {!cancelado && (
              <section className="mt-3 pt-3 border-t border-gray-200 text-xs leading-snug">
                <h2 className="text-sm font-bold text-[#1B2A4A]">Seus deveres</h2>
                <p className="mt-0.5 font-medium text-orange-700">{AVISO_DEVOLUCAO}</p>
                <ul className="mt-2 space-y-1.5 text-gray-600">
                  {DEVERES_PTA.map((d) => (
                    <li key={d.titulo}>
                      <strong className="font-semibold text-gray-900">{d.titulo}:</strong> {d.texto}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-gray-600">{AVISO_PRAZO}</p>
              </section>
            )}

            <p className="mt-3 text-[11px] text-gray-500">Dúvidas ou alterações, fale com o Facilities.</p>
          </>
        )}
      </main>
    </div>
  );
};
