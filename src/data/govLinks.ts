/**
 * Official Bangladesh government service portals.
 * Only the government's own domains (.gov.bd) are listed. They were cross-checked against several public
 * sources including Bangladesh embassy and government websites. Portals can move, so the page tells users
 * to confirm the address ends in .gov.bd before entering any personal details.
 */
export interface GovLink {
  id: string;
  titleBn: string;
  titleEn: string;
  descBn: string;
  descEn: string;
  url: string;
}

export const GOV_LINKS: GovLink[] = [
  {
    id: 'epassport',
    titleBn: 'ই-পাসপোর্ট',
    titleEn: 'e-Passport',
    descBn: 'অনলাইনে আবেদন, অ্যাপয়েন্টমেন্ট ও আবেদনের অবস্থা দেখা।',
    descEn: 'Apply online, book an appointment and track your application.',
    url: 'https://www.epassport.gov.bd/',
  },
  {
    id: 'nid',
    titleBn: 'জাতীয় পরিচয়পত্র (NID)',
    titleEn: 'National ID (NID)',
    descBn: 'নির্বাচন কমিশনের NID সেবা: কপি ডাউনলোড, সংশোধন ও যাচাই।',
    descEn: 'Election Commission NID services: download, correction and verification.',
    url: 'https://services.nidw.gov.bd/nid-pub/',
  },
  {
    id: 'birth',
    titleBn: 'জন্ম নিবন্ধন যাচাই',
    titleEn: 'Birth registration verification',
    descBn: '১৭ সংখ্যার জন্ম নিবন্ধন সনদ অনলাইনে যাচাই।',
    descEn: 'Verify a 17-digit birth registration certificate online.',
    url: 'https://everify.bdris.gov.bd/',
  },
  {
    id: 'etin',
    titleBn: 'ই-টিআইএন ও আয়কর',
    titleEn: 'e-TIN and income tax',
    descBn: 'জাতীয় রাজস্ব বোর্ডের ই-টিআইএন নিবন্ধন ও রিটার্ন পোর্টাল।',
    descEn: 'National Board of Revenue e-TIN registration and return portal.',
    url: 'https://secure.incometax.gov.bd/',
  },
];
