import React from 'react';
import { ShieldCheck, Laptop, Smartphone, Languages, Sparkles } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Card, GhostButton, PageShell } from './ui';

export const AboutPage: React.FC = () => {
  const { setActiveModule, language } = useWorkspace();
  const bn = language === 'bn';

  const points = [
    {
      icon: ShieldCheck,
      bn: ['আপনার ফাইল আপনার কাছেই', 'PDF, ছবি ও OCR-এর বেশিরভাগ টুল আপনার ব্রাউজারেই চলে, ফাইল সার্ভারে যায় না। শুধু AI টুল (যেমন AI Command Center) অনুরোধ সার্ভারে পাঠায়।'],
      en: ['Your files stay with you', 'Most PDF, image and OCR tools run inside your browser, so files are not uploaded. Only AI tools (such as the AI Command Center) send requests to our server.'],
    },
    {
      icon: Languages,
      bn: ['বাংলা আগে', 'বাংলা ও ইংরেজি দুই ভাষায় চলে। বাংলা OCR ও যুক্তবর্ণসহ লেখা সমর্থিত।'],
      en: ['Bangla first', 'Works in Bangla and English, with Bangla OCR and conjunct-letter support.'],
    },
    {
      icon: Sparkles,
      bn: ['ফ্রি ও Pro', 'অনেক টুল ফ্রি, বিজ্ঞাপনে চলে। Pro লাইসেন্স কী নিলে AI ও ব্যাচের মতো ফিচার ও বেশি সীমা মেলে।'],
      en: ['Free and Pro', 'Many tools are free and supported by ads. A Pro licence key unlocks AI, batch tools and higher limits.'],
    },
    {
      icon: Laptop,
      bn: ['সব ডিভাইসে', 'ব্রাউজারে সরাসরি, Windows ও Linux ডেস্কটপ অ্যাপে, আর ফোনে হোম স্ক্রিনে ইনস্টল করে ব্যবহার করা যায়।'],
      en: ['On every device', 'Use it in the browser, as a Windows or Linux desktop app, or install it on your phone home screen.'],
    },
  ];

  return (
    <PageShell
      title={bn ? 'মায়িশা ওয়ার্কস্পেস সম্পর্কে' : 'About MAISHAA WORKSPACE'}
      subtitle={
        bn
          ? 'বাংলাদেশের শিক্ষার্থী, চাকরিপ্রার্থী ও অফিসকর্মীদের জন্য PDF, ছবি, OCR ও অফিস টুলের একটি জায়গা।'
          : 'One place for PDF, image, OCR and office tools, built for students, job seekers and office workers in Bangladesh.'
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {points.map((p, i) => (
          <Card key={i}>
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 shrink-0 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center">
                <p.icon className="w-4 h-4 text-teal-300" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-white">{(bn ? p.bn : p.en)[0]}</h2>
                <p className="mt-1 text-sm text-slate-300 leading-relaxed">{(bn ? p.bn : p.en)[1]}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="mt-5">
        <h2 className="text-sm font-bold text-white">{bn ? 'আমাদের প্রতিশ্রুতি' : 'Our promise'}</h2>
        <p className="mt-2 text-sm text-slate-300 leading-relaxed">
          {bn
            ? 'যে ফিচার সত্যিই কাজ করে না, তা আমরা চালু দেখাই না। ফলাফল নকল করা হয় না। কোনো টুলের সীমা থাকলে তা সেই টুলের পাতাতেই লেখা থাকে।'
            : 'We do not show features that do not really work, and we never fake results. If a tool has limits, they are written on that tool’s page.'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <GhostButton onClick={() => setActiveModule('download')}>
            <Smartphone className="w-4 h-4 inline mr-1.5" />
            {bn ? 'অ্যাপ ডাউনলোড' : 'Get the app'}
          </GhostButton>
          <GhostButton onClick={() => setActiveModule('contact')}>{bn ? 'যোগাযোগ' : 'Contact us'}</GhostButton>
        </div>
        <p className="mt-4 text-[11px] text-slate-500">
          © {new Date().getFullYear()} MAISHAA. {bn ? 'সর্বস্বত্ব সংরক্ষিত। সাইটের কোড, নকশা ও ব্র্যান্ড অনুমতি ছাড়া কপি বা পুনর্বিতরণ করা যাবে না।' : 'All rights reserved. The site code, design and brand may not be copied or redistributed without permission.'}
        </p>
      </Card>
    </PageShell>
  );
};
