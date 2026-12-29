import React, { useCallback, useEffect, useState } from 'react';
import { Copy, ExternalLink, Loader2, Mail, MessageCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useToast } from './Toast';

type Situacao = 'carregando' | 'ativo' | 'revogado' | 'expirado' | 'erro';

function hojeBrasilia(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

/** Obtém (ou cria) o link público somente leitura de um agendamento enquanto `ativo` for true. */
export function useLinkVisualizacao(agendamentoId: string | null, dataFim: string | null, ativo: boolean) {
  const [url, setUrl] = useState<string | null>(null);
  const [situacao, setSituacao] = useState<Situacao>('carregando');

  const buscar = useCallback(
    async (novo: boolean) => {
      if (!agendamentoId) return;
      setSituacao('carregando');
      setUrl(null);
      const { data, error } = await supabase.rpc('obter_link_agendamento', {
        p_agendamento_id: agendamentoId,
        p_novo: novo,
      });
      if (error) {
        console.error('Erro ao obter link de visualização:', error);
        setSituacao('erro');
      } else if (data) {
        setUrl(`${window.location.origin}/ver/${data}`);
        setSituacao('ativo');
      } else {
        setSituacao('revogado');
      }
    },
    [agendamentoId]
  );

  useEffect(() => {
    if (!ativo || !agendamentoId) return;
    if (dataFim && dataFim.slice(0, 10) < hojeBrasilia()) {
      setUrl(null);
      setSituacao('expirado');
      return;
    }
    buscar(false);
  }, [ativo, agendamentoId, dataFim, buscar]);

  const revogar = useCallback(async (): Promise<boolean> => {
    if (!agendamentoId) return false;
    const { error } = await supabase.rpc('revogar_link_agendamento', { p_agendamento_id: agendamentoId });
    if (error) return false;
    setUrl(null);
    setSituacao('revogado');
    return true;
  }, [agendamentoId]);

  return { url, situacao, revogar, gerarNovo: () => buscar(true), tentarDeNovo: () => buscar(false) };
}

/** Mensagem curta: os detalhes e deveres ficam na página do link. */
export function mensagemComLink(nome: string, url: string): string {
  return `Olá, ${nome}! Seu agendamento de PTA foi efetuado com sucesso. ✅\n\nVeja a data, o local e as orientações de uso:\n${url}`;
}

/** Botões de envio do link. Ficam desativados enquanto não há link ativo. */
export const BotoesEnviarLink: React.FC<{ url: string | null; nome: string; contato: string; assunto: string }> = ({
  url, nome, contato, assunto,
}) => {
  const texto = url ? encodeURIComponent(mensagemComLink(nome, url)) : '';
  const tel = contato.replace(/\D/g, '');
  const base = 'flex items-center justify-center gap-2 px-4 py-3 text-white font-bold text-sm rounded-lg transition-colors';
  const inativo = 'opacity-40 pointer-events-none';
  return (
    <div className="grid grid-cols-2 gap-3">
      <a
        href={url ? `https://wa.me/${tel ? `55${tel}` : ''}?text=${texto}` : undefined}
        aria-disabled={!url}
        target="_blank"
        rel="noopener noreferrer"
        className={`${base} bg-green-600 hover:bg-green-700 ${url ? '' : inativo}`}
      >
        <MessageCircle className="w-5 h-5" /> WhatsApp
      </a>
      <a
        href={url ? `mailto:?subject=${encodeURIComponent(assunto)}&body=${texto}` : undefined}
        aria-disabled={!url}
        className={`${base} bg-[#1B2A4A] hover:bg-[#152238] ${url ? '' : inativo}`}
      >
        <Mail className="w-5 h-5" /> E-mail
      </a>
    </div>
  );
};

export const PainelLinkVisualizacao: React.FC<{ link: ReturnType<typeof useLinkVisualizacao> }> = ({ link }) => {
  const toast = useToast();
  const [confirmando, setConfirmando] = useState(false);
  const { url, situacao } = link;

  const copiar = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copiado', 'Quem abrir só consegue visualizar este agendamento.');
    } catch {
      toast.warning('Não foi possível copiar', 'Abra em "Ver como fica" e copie o endereço.');
    }
  };

  const revogar = async () => {
    setConfirmando(false);
    if (await link.revogar()) toast.success('Link revogado', 'Quem já recebeu não consegue mais abrir.');
    else toast.error('Erro ao revogar', 'O link continua ativo. Tente novamente.');
  };

  const acao = 'flex items-center gap-1 py-1 font-semibold text-[#2563EB] hover:underline';

  return (
    <div className="text-xs text-gray-600">
      {situacao === 'carregando' && (
        <p className="flex items-center gap-2 py-1">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Gerando link de visualização...
        </p>
      )}

      {situacao === 'ativo' && url && (
        <>
          <p>Envie o link do agendamento. Ele expira após a data de devolução.</p>
          {confirmando ? (
            <div className="flex items-center gap-4 mt-1 flex-wrap">
              <span>Quem já recebeu perde o acesso.</span>
              <button type="button" onClick={revogar} className="py-1 font-semibold text-rose-700 hover:underline">Revogar</button>
              <button type="button" onClick={() => setConfirmando(false)} className="py-1 font-semibold hover:underline">Manter</button>
            </div>
          ) : (
            <div className="flex items-center gap-4 mt-1 flex-wrap">
              <button type="button" onClick={copiar} className={acao}><Copy className="w-3.5 h-3.5" /> Copiar link</button>
              <a href={url} target="_blank" rel="noopener noreferrer" className={acao}><ExternalLink className="w-3.5 h-3.5" /> Ver como fica</a>
              <button type="button" onClick={() => setConfirmando(true)} className="py-1 ml-auto text-gray-500 hover:text-rose-700 hover:underline">Revogar</button>
            </div>
          )}
        </>
      )}

      {situacao === 'revogado' && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span>O link deste agendamento foi revogado.</span>
          <button type="button" onClick={link.gerarNovo} className={acao}>Gerar novo link</button>
        </div>
      )}

      {situacao === 'expirado' && <p>Link expirado: a data de devolução já passou.</p>}

      {situacao === 'erro' && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-rose-700">Não foi possível gerar o link.</span>
          <button type="button" onClick={link.tentarDeNovo} className={acao}>Tentar de novo</button>
        </div>
      )}
    </div>
  );
};
