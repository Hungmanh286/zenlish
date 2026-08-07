import { ToeicTopic } from '../types';

export interface PartOverview {
  part: string;
  name: string;
  questionCount: number;
  timeLimit: string;
  maxScore: number;
  submarineTargetCount: number; // Goal out of questions
  description: string;
}

export const TOEIC_PARTS_OVERVIEW: PartOverview[] = [
  {
    part: 'Part 1',
    name: 'Mô tả tranh (Photographs)',
    questionCount: 6,
    timeLimit: '45 phút (dùng chung LC)',
    maxScore: 495,
    submarineTargetCount: 5,
    description: 'Nghe 4 câu mô tả về 1 bức tranh, chọn câu đúng nhất mô tả hành động hoặc trạng thái.',
  },
  {
    part: 'Part 2',
    name: 'Hỏi - Đáp (Question - Response)',
    questionCount: 25,
    timeLimit: '45 phút (dùng chung LC)',
    maxScore: 495,
    submarineTargetCount: 20,
    description: 'Nghe 1 câu hỏi/câu nói và 3 phương án trả lời (A, B, C). Tìm câu phản hồi logic nhất.',
  },
  {
    part: 'Part 3',
    name: 'Đoạn hội thoại (Conversations)',
    questionCount: 39,
    timeLimit: '45 phút (dùng chung LC)',
    maxScore: 495,
    submarineTargetCount: 31,
    description: 'Nghe các đoạn hội thoại giữa 2 hoặc 3 người, trả lời 3 câu hỏi cho mỗi đoạn.',
  },
  {
    part: 'Part 4',
    name: 'Bài nói ngắn / Độc thoại (Talks)',
    questionCount: 30,
    timeLimit: '45 phút (dùng chung LC)',
    maxScore: 495,
    submarineTargetCount: 24,
    description: 'Nghe 1 bài nói đơn (thông báo, tin nhắn thoại, bài phát biểu), trả lời 3 câu hỏi.',
  },
  {
    part: 'Part 5',
    name: 'Hoàn thành câu (Incomplete Sentences)',
    questionCount: 30,
    timeLimit: '75 phút (dùng chung RC)',
    maxScore: 495,
    submarineTargetCount: 24,
    description: 'Điền từ/cụm từ thích hợp vào chỗ trống trong câu (Từ loại, thì, từ vựng, liên từ...). Tối đa 30s/câu.',
  },
  {
    part: 'Part 6',
    name: 'Hoàn thành đoạn văn (Text Completion)',
    questionCount: 16,
    timeLimit: '75 phút (dùng chung RC)',
    maxScore: 495,
    submarineTargetCount: 12,
    description: 'Điền từ, ngữ pháp hoặc 1 câu hoàn chỉnh vào chỗ trống trong 4 đoạn văn ngắn.',
  },
  {
    part: 'Part 7',
    name: 'Đọc hiểu đoạn đơn & đa (Reading Comprehension)',
    questionCount: 54,
    timeLimit: '75 phút (dùng chung RC)',
    maxScore: 495,
    submarineTargetCount: 36,
    description: 'Đọc hiểu 10 đoạn đơn (29 câu) và 5 bài đoạn đôi/ba (25 câu) như email, memo, thông báo, hợp đồng.',
  },
];

export const COMMON_TOEIC_TOPICS: ToeicTopic[] = [
  {
    id: 1,
    name: 'Corporate Development',
    englishName: 'Corporate Development',
    description: 'Research, product development, market expansion',
    vocabSample: ['research', 'development', 'market analysis', 'innovation', 'patent'],
  },
  {
    id: 2,
    name: 'Dining Out',
    englishName: 'Dining Out',
    description: 'Business and informal lunches, banquets, receptions',
    vocabSample: ['banquet', 'reception', 'catering', 'reservation', 'beverage'],
  },
  {
    id: 3,
    name: 'Entertainment',
    englishName: 'Entertainment',
    description: 'Cinema, theater, music, art, exhibition, museum, media',
    vocabSample: ['exhibition', 'gallery', 'performance', 'ticket', 'venue'],
  },
  {
    id: 4,
    name: 'Finance and Budgeting',
    englishName: 'Finance and Budgeting',
    description: 'Banking, investment, tax, accounting, financial reports',
    vocabSample: ['budget', 'expenditure', 'revenue', 'invoice', 'audit'],
  },
  {
    id: 5,
    name: 'General Business',
    englishName: 'General Business',
    description: 'Contract, negotiation, merger, marketing, sales, warranties',
    vocabSample: ['contract', 'negotiation', 'agreement', 'proposal', 'warranty'],
  },
  {
    id: 6,
    name: 'Health',
    englishName: 'Health',
    description: 'Medical insurance, visiting a doctor/dentist/clinic',
    vocabSample: ['insurance', 'clinic', 'appointment', 'physician', 'prescription'],
  },
  {
    id: 7,
    name: 'Housing / Property',
    englishName: 'Housing / Corporate Property',
    description: 'Construction, specification, buying and renting, electric and gas',
    vocabSample: ['lease', 'tenant', 'property', 'renovation', 'utilities'],
  },
  {
    id: 8,
    name: 'Office',
    englishName: 'Office Operations',
    description: 'Board meetings, letters, telephone calls, emails, equipment',
    vocabSample: ['memorandum', 'agenda', 'minutes', 'schedule', 'supervisor'],
  },
  {
    id: 9,
    name: 'Personnel',
    englishName: 'Personnel & HR',
    description: 'Recruiting, hiring, retiring, salary, promotion, job application',
    vocabSample: ['applicant', 'resume', 'candidate', 'qualification', 'benefit'],
  },
  {
    id: 10,
    name: 'Purchasing & Travel',
    englishName: 'Purchasing & Travel',
    description: 'Shopping, ordering, shipping, train, airplane, car rental',
    vocabSample: ['supplier', 'discount', 'shipment', 'itinerary', 'boarding pass'],
  },
];
