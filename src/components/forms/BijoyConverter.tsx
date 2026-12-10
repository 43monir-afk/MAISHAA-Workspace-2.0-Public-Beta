import React, { useMemo, useState } from 'react';
import { convertBijoyToUnicode, scanUnmapped, looksLikeBijoy, hasBengaliUnicode } from 'bijoy2unicode';
import { Copy, Download, Eraser } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { downloadFileOnce } from '../../utils/downloadHelper';

/** Converts legacy Bijoy (ANSI) text to Unicode Bangla, entirely in the browser. */
export const BijoyConverter: React.FC = () => {
  const { language, showNotification } = useWorkspace();
  const bn = language === 'bn';
  const [input, setInput] = useState('');

  const { output, leftovers, hint } = useMemo(() => {
    if (!input.trim()) return { output: '', leftovers: [] as string[], hint: 'none' as const };
    // Text that is already Unicode Bangla is returned as it is, never re-converted.
    if (hasBengaliUnicode(input)) return { output: input, leftovers: [] as string[], hint: 'unicode' as const };
    const out = convertBijoyToUnicode(input);
    return {
      output: out,
      leftovers: Array.from(scanUnmapped(out).keys()),
      // Bijoy is typed with ordinary Latin letters, so plain English cannot always be told apart.
      hint: (looksLikeBijoy(input) ? 'none' : 'unsure') as 'none' | 'unsure',
    };
  }, [input]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(output);
      showNotification(bn ? 'ইউনিকোড টেক্সট কপি হয়েছে।' : 'Unicode text copied.');
    } catch {
      showNotification(bn ? 'কপি করা যায়নি, টেক্সট নিজে সিলেক্ট করে কপি করুন।' : 'Copy failed — select the text and copy it manually.');
    }
  };

  const save = async () => {
    const blob = new Blob(['﻿' + output], { type: 'text/plain;charset=utf-8' });
    await downloadFileOnce(blob, 'bijoy-to-unicode.txt');
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4" data-testid="bijoy-converter">
      <h3 className="text-sm font-bold text-white">
        {bn ? 'বিজয় → ইউনিকোড কনভার্টার' : 'Bijoy → Unicode converter'}
      </h3>
      <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
        {bn
          ? 'পুরোনো বিজয় (ANSI) ফন্টে লেখা টেক্সট এখানে বসান, ইউনিকোড বাংলা পাবেন। সবকিছু আপনার ব্রাউজারেই হয়, কিছু আপলোড হয় না।'
          : 'Paste text typed in the old Bijoy (ANSI) font to get Unicode Bangla. Everything runs in your browser; nothing is uploaded.'}
      </p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-300">{bn ? 'বিজয় টেক্সট' : 'Bijoy text'}</span>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={6}
            spellCheck={false}
            placeholder="Avgvi ‡mvbvi evsjv"
            className="mt-1 w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-sm text-slate-100 font-mono focus:outline-none focus:border-teal-500"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-slate-300">{bn ? 'ইউনিকোড ফল' : 'Unicode result'}</span>
          <textarea
            value={output}
            readOnly
            rows={6}
            lang="bn"
            className="mt-1 w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-sm text-slate-100 focus:outline-none"
          />
        </label>
      </div>
      {hint === 'unicode' && (
        <p className="mt-2 text-[11px] text-sky-300" role="status">
          {bn ? 'এই লেখা আগে থেকেই ইউনিকোড বাংলা, কনভার্ট করার দরকার নেই।' : 'This text is already Unicode Bangla; no conversion needed.'}
        </p>
      )}
      {hint === 'unsure' && (
        <p className="mt-2 text-[11px] text-amber-300" role="status">
          {bn
            ? 'এটা বিজয় লেখা কি না নিশ্চিত নই। সাধারণ ইংরেজি লেখা হলে কনভার্ট করবেন না, ফল অর্থহীন হবে।'
            : 'Cannot tell if this is Bijoy text. If it is ordinary English, do not convert it — the result will be meaningless.'}
        </p>
      )}
      {leftovers.length > 0 && (
        <p className="mt-2 text-[11px] text-amber-300" role="status">
          {bn
            ? `কিছু চিহ্ন চেনা যায়নি: ${leftovers.slice(0, 8).join(' ')} — মূল লেখা বিজয় না হলে ফল ঠিক নাও হতে পারে। ফল একবার দেখে নিন।`
            : `Some characters were not recognised: ${leftovers.slice(0, 8).join(' ')}. If the source is not Bijoy the result may be wrong — please review it.`}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={copy} disabled={!output} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-40 text-slate-950 text-xs font-bold">
          <Copy className="w-3.5 h-3.5" />{bn ? 'কপি' : 'Copy'}
        </button>
        <button onClick={save} disabled={!output} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 disabled:opacity-40 text-slate-200 text-xs font-bold">
          <Download className="w-3.5 h-3.5" />{bn ? '.txt ডাউনলোড' : 'Download .txt'}
        </button>
        <button onClick={() => setInput('')} disabled={!input} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 disabled:opacity-40 text-slate-200 text-xs font-bold">
          <Eraser className="w-3.5 h-3.5" />{bn ? 'মুছুন' : 'Clear'}
        </button>
      </div>
    </div>
  );
};
