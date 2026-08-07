import { Lesson } from '../types';

export const SUBMARINE_LESSONS: Lesson[] = [
  {
    id: 1,
    title: 'Lesson 1: Cấu trúc câu, Động từ',
    subtitle: 'Thành phần câu, các loại động từ & 12 thì cơ bản trong TOEIC',
    pageRange: 'Trang 8 - 26',
    grammarFocus: 'Sentence Structure, Verb Tenses & Voice',
    summary: 'Nắm vững 8 từ loại cơ bản, 5 cấu trúc câu chính (S+V, S+V+C, S+V+O, S+V+O+O, S+V+O+C), phân biệt Nội / Ngoại động từ, 12 thì tiếng Anh và dạng Bị động.',
    threeStepsGuide: [
      'Bước 1: Chia câu thành các cụm S, V, O, C, M. Xác định dấu hiệu thì (yesterday, already, by next year...) và dạng động từ (Chủ động nếu có O, Bị động if no O).',
      'Bước 2: Kiểm tra sự hòa hợp S - V (S số ít -> V thêm -s/es ở Hiện tại đơn, S số nhiều -> V nguyên thể).',
      'Bước 3: Mở đáp án check lại -> Dịch nghĩa câu hỏi & 4 đáp án để ghi nhớ từ vựng.'
    ],
    theorySections: [
      {
        title: 'I. 8 Từ loại cơ bản trong Tiếng Anh',
        content: 'Mỗi từ loại đóng vai trò vị trí và chức năng nhất định trong câu:',
        tableHeaders: ['Từ loại', 'Phân loại / Chức năng', 'Ví dụ'],
        tableRows: [
          ['1. Danh từ (Noun)', 'Chỉ người, đồ vật, con vật, nơi chốn... (Đếm được / Không đếm được)', 'book, employee, information, equipment'],
          ['2. Đại từ (Pronoun)', 'Thay thế danh từ phía trước (Nhân xưng, Sở hữu, Bất định)', 'I, me, mine, someone, everyone, itself'],
          ['3. Động từ (Verb)', 'Chỉ hành động hoặc trạng thái của chủ ngữ', 'rise, submit, consider, develop, recommend'],
          ['4. Tính từ (Adjective)', 'Bổ nghĩa trực tiếp cho danh từ hoặc bổ nghĩa cho chủ ngữ sau Linking V', 'kind teacher, The proposal is convincing'],
          ['5. Trạng từ (Adverb)', 'Bổ nghĩa cho V, Adj, Adv khác, cụm từ hoặc cả mệnh đề', 'speak fluently, extremely beautiful, right after'],
          ['6. Giới từ (Preposition)', 'Liên kết danh từ/đại từ với thành phần khác (chỉ thời gian, nơi chốn)', 'in the office, responsible for, prior to'],
          ['7. Liên từ (Conjunction)', 'Kết nối từ, cụm từ hoặc mệnh đề (FANBOYS, because, although)', 'both...and, because, although, so that'],
          ['8. Hạn định từ (Determiner)', 'Đứng trước danh từ để giới hạn và xác định danh từ', 'a, an, the, this, my, each, several']
        ]
      },
      {
        title: 'II. Thành phần câu & Dạng động từ',
        content: 'Mọi câu tiếng Anh được cấu tạo từ các thành phần cơ bản: Subject (S), Verb (V), Object (O), Complement (C), Modifier (M):',
        tableHeaders: ['Dạng động từ', 'Cấu trúc câu', 'Ví dụ'],
        tableRows: [
          ['Nội động từ (không có O)', 'S + V', 'The Sun rises in the East. / Prices rose sharply.'],
          ['Nội động từ (Linking Verb)', 'S + V + C', 'He looks happy. / The contract remains valid.'],
          ['Ngoại động từ đơn', 'S + V + O', 'He learns English at school.'],
          ['Ngoại động từ kép', 'S + V + O1 + O2', 'He gave me a book. / The company offered us a discount.'],
          ['Ngoại động từ + Bổ ngữ', 'S + V + O + C', 'He considered the idea interesting. / Make the process easy.']
        ]
      },
      {
        title: 'III. Câu Bị Động (Passive Voice)',
        content: 'Công thức tổng quát: S + be + PII (V3/ed) + (by O)',
        examples: [
          { sentence: 'The mechanic fixed my broken car.', translation: '-> My broken car was fixed by the mechanic.' },
          { sentence: 'They will hold a meeting next month.', translation: '-> A meeting will be held next month.' },
          { sentence: 'The staff must submit the report today.', translation: '-> The report must be submitted today.' }
        ],
        bulletPoints: [
          'Nội động từ (arrive, happen, occur, exist, sleep, walk, sit...) KHÔNG chia bị động vì không có tân ngữ.',
          'Nếu sau chỗ trống có Tân ngữ (Noun) -> chọn Động từ Chủ động.',
          'Nếu sau chỗ trống không có Tân ngữ (thường là giới từ/trạng từ/dấu chấm) -> chọn Động từ Bị động (be + PII).'
        ]
      }
    ],
    questions: [
      {
        id: 101,
        part: 'Part 5',
        questionText: 'Last week Parmax Corporation _______ a disagreement with its main competitor concerning patent infringement.',
        options: [
          { id: 'A', text: 'settling' },
          { id: 'B', text: 'settler' },
          { id: 'C', text: 'settle' },
          { id: 'D', text: 'settled' }
        ],
        correctAnswer: 'D',
        grammarCategory: 'Chia động từ (Verb Tense)',
        explanation: 'Dấu hiệu "Last week" chỉ thời gian trong quá khứ -> Cần động từ chính chia ở thì Quá khứ đơn (V-ed). Đáp án D.',
        translation: 'Tuần trước, tập đoàn Parmax đã giải quyết bất đồng với đối thủ cạnh tranh chính về việc vi phạm bằng sáng chế.'
      },
      {
        id: 102,
        part: 'Part 5',
        questionText: 'After the team meeting next week, Ms. Li _______ whether the project deadline needs to be changed.',
        options: [
          { id: 'A', text: 'to decide' },
          { id: 'B', text: 'deciding' },
          { id: 'C', text: 'will decide' },
          { id: 'D', text: 'has decided' }
        ],
        correctAnswer: 'C',
        grammarCategory: 'Chia động từ (Verb Tense)',
        explanation: 'Dấu hiệu "next week" (tuần tới) chỉ hành động trong tương lai -> Chọn động từ chia ở Tương lai đơn (will decide). Đáp án C.',
        translation: 'Sau cuộc họp nhóm tuần tới, cô Li sẽ quyết định xem hạn chót của dự án có cần phải thay đổi hay không.'
      },
      {
        id: 103,
        part: 'Part 5',
        questionText: 'Mr. Khana made a phone call yesterday during which he _______ for the delay in the shipment of the clothing order.',
        options: [
          { id: 'A', text: 'to apologize' },
          { id: 'B', text: 'apologized' },
          { id: 'C', text: 'apologize' },
          { id: 'D', text: 'will be apologizing' }
        ],
        correctAnswer: 'B',
        grammarCategory: 'Chia động từ (Verb Tense)',
        explanation: 'Mệnh đề có "yesterday" chỉ quá khứ -> Cần V2/ed làm động từ chính -> apologized. Đáp án B.',
        translation: 'Ông Khana đã gọi điện ngày hôm qua, trong đó ông gửi lời xin lỗi về sự chậm trễ trong chuyến hàng quần áo.'
      },
      {
        id: 104,
        part: 'Part 5',
        questionText: 'The mayor’s speech at Monday’s business breakfast _______ and will be broadcast later this week.',
        options: [
          { id: 'A', text: 'record' },
          { id: 'B', text: 'recording' },
          { id: 'C', text: 'being recorded' },
          { id: 'D', text: 'was recorded' }
        ],
        correctAnswer: 'D',
        grammarCategory: 'Câu Bị động (Passive Voice)',
        explanation: 'Bài phát biểu của thị trưởng "đã được ghi âm" (bị động quá khứ) -> S + was/were + PII -> was recorded. Đáp án D.',
        translation: 'Bài phát biểu của thị trưởng tại bữa sáng doanh nghiệp hôm thứ Hai đã được ghi âm và sẽ phát sóng vào cuối tuần này.'
      },
      {
        id: 105,
        part: 'Part 5',
        questionText: 'Sookie Choi’s latest children’s book is being _______ by Chung-He Park.',
        options: [
          { id: 'A', text: 'illustrating' },
          { id: 'B', text: 'illustrated' },
          { id: 'C', text: 'illustration' },
          { id: 'D', text: 'illustrates' }
        ],
        correctAnswer: 'B',
        grammarCategory: 'Câu Bị động (Passive Voice)',
        explanation: 'Cấu trúc Bị động hiện tại tiếp diễn: is being + PII (V3/ed). Phía sau có "by Chung-He Park" -> illustrated. Đáp án B.',
        translation: 'Cuốn sách thiếu nhi mới nhất của Sookie Choi đang được minh họa bởi Chung-He Park.'
      }
    ]
  },
  {
    id: 2,
    title: 'Lesson 2: Động từ đặc biệt: To V, V-ing, PII',
    subtitle: 'Cấu trúc cố định, Danh động từ & Mệnh đề rút gọn trong TOEIC',
    pageRange: 'Trang 27 - 39',
    grammarFocus: 'Infinitive (To V), Gerund (V-ing), Participle (PII)',
    summary: 'Phân biệt cách dùng To-V, V-ing và PII. Nắm lòng bảng động từ đi kèm To-V (decide to V, plan to V...), đi kèm V-ing (avoid V-ing, consider V-ing...) và quy tắc Rút gọn mệnh đề.',
    threeStepsGuide: [
      'Bước 1: Xác định câu đã có Động từ chính (chia thì) hay chưa.',
      'Bước 2: Nếu đã có Động từ chính -> Loại các đáp án chia thì. Chỗ trống là Động từ phụ (To V, V-ing, PII).',
      'Bước 3: Dựa vào cấu trúc cố định (offer to V, suggest Ving) hoặc rút gọn mệnh đề: V-ing nếu mang nghĩa chủ động (có tân ngữ), PII nếu bị động.'
    ],
    theorySections: [
      {
        title: 'I. Động từ dạng To - V',
        content: 'To-V có thể làm Chủ ngữ, Tân ngữ, Bổ ngữ hoặc chỉ Mục đích (To V = in order to V = so as to V).',
        tableHeaders: ['Cấu trúc Động từ + to V', 'Cấu trúc Động từ + Tân ngữ + to V'],
        tableRows: [
          ['Tend to V: có xu hướng làm gì', 'Advise sb to V: khuyên ai làm gì'],
          ['Decide to V: quyết định làm gì', 'Ask / Tell sb to V: yêu cầu / bảo ai làm gì'],
          ['Expect / Plan to V: mong đợi / dự định', 'Encourage sb to V: khuyến khích ai'],
          ['Manage / Offer to V: xoay sở / đề nghị', 'Invite / Permit sb to V: mời / cho phép ai'],
          ['Promise / Prepare to V: hứa / chuẩn bị', 'Remind / Want sb to V: nhắc nhở / muốn ai']
        ]
      },
      {
        title: 'II. Hiện tại phân từ (V-ing) & Cụm cố định',
        content: 'V-ing làm Chủ ngữ, Tân ngữ của Động từ/Giới từ, Tính từ chỉ bản chất hoặc Rút gọn mệnh đề quan hệ chủ động.',
        tableHeaders: ['Động từ + V-ing', 'Cụm từ đặc biệt đi với To + V-ing / N'],
        tableRows: [
          ['Avoid V-ing (tránh làm gì)', 'Look forward to + V-ing/N (mong chờ)'],
          ['Consider V-ing (cân nhắc)', 'Be / Get used to + V-ing/N (quen với)'],
          ['Delay / Postpone V-ing (trì hoãn)', 'Commit to / Dedicate to + V-ing/N (cam kết/cống hiến)'],
          ['Enjoy / Mind / Suggest V-ing', 'Object to + V-ing/N (phản đối)'],
          ['Finish / Keep V-ing (hoàn thành/tiếp tục)', 'Contribute to / Adapt to + V-ing/N (đóng góp/thích nghi)']
        ]
      },
      {
        title: 'III. Quá quá phân từ (PII/V3) & Rút gọn mệnh đề',
        content: 'PII dùng trong thì hoàn thành, câu bị động, tính từ bị động (I am shocked) hoặc rút gọn mệnh đề bị động.',
        examples: [
          { sentence: 'The documents which were submitted yesterday are confidential.', translation: '-> The documents submitted yesterday are confidential.' },
          { sentence: 'After she had finished cleaning the room, she enjoyed coffee.', translation: '-> Having finished cleaning the room, she enjoyed coffee.' }
        ]
      }
    ],
    questions: [
      {
        id: 201,
        part: 'Part 5',
        questionText: 'Ms. Harrison would like _______ a meeting with the regional sales managers to discuss next year’s budget proposal.',
        options: [
          { id: 'A', text: 'schedule' },
          { id: 'B', text: 'scheduling' },
          { id: 'C', text: 'to schedule' },
          { id: 'D', text: 'scheduled' }
        ],
        correctAnswer: 'C',
        grammarCategory: 'Cấu trúc To V',
        explanation: 'Cấu trúc "would like + to V" (muốn làm gì) -> to schedule. Đáp án C.',
        translation: 'Cô Harrison muốn lên lịch một cuộc họp với các quản lý bán hàng khu vực để thảo luận về đề xuất ngân sách năm tới.'
      },
      {
        id: 202,
        part: 'Part 5',
        questionText: 'The employees _______ in the training program will receive a certificate upon completion.',
        options: [
          { id: 'A', text: 'participate' },
          { id: 'B', text: 'participating' },
          { id: 'C', text: 'participated' },
          { id: 'D', text: 'to participate' }
        ],
        correctAnswer: 'B',
        grammarCategory: 'Rút gọn MĐQH Chủ động',
        explanation: 'Câu đã có động từ chính "will receive". Chỗ trống bổ nghĩa cho "The employees" (những nhân viên người mà tham gia) -> Rút gọn MĐQH chủ động thành V-ing: participating. Đáp án B.',
        translation: 'Các nhân viên tham gia chương trình đào tạo sẽ nhận được chứng chỉ khi hoàn thành.'
      },
      {
        id: 203,
        part: 'Part 5',
        questionText: 'The company postponed _______ the new product line due to unexpected supply chain issues.',
        options: [
          { id: 'A', text: 'launch' },
          { id: 'B', text: 'to launch' },
          { id: 'C', text: 'launching' },
          { id: 'D', text: 'launched' }
        ],
        correctAnswer: 'C',
        grammarCategory: 'Cấu trúc V-ing',
        explanation: 'Cấu trúc "postpone + V-ing" (hoãn làm gì đó) -> launching. Đáp án C.',
        translation: 'Công ty đã hoãn việc ra mắt dòng sản phẩm mới do các vấn đề bất ngờ về chuỗi cung ứng.'
      },
      {
        id: 204,
        part: 'Part 5',
        questionText: 'Many businesses promote carpooling _______ traffic congestion.',
        options: [
          { id: 'A', text: 'is prevented' },
          { id: 'B', text: 'prevent' },
          { id: 'C', text: 'to prevent' },
          { id: 'D', text: 'prevented' }
        ],
        correctAnswer: 'C',
        grammarCategory: 'To V chỉ mục đích',
        explanation: 'Cần To-V để chỉ mục đích "để ngăn chặn tắc nghẽn giao thông" (to prevent). Đáp án C.',
        translation: 'Nhiều doanh nghiệp khuyến khích đi chung xe để ngăn ngừa ùn tắc giao thông.'
      }
    ]
  },
  {
    id: 3,
    title: 'Lesson 3: Danh từ, Đại từ',
    subtitle: 'Nhận biết đuôi Danh từ, Hạn định từ & Các loại Đại từ',
    pageRange: 'Trang 40 - 53',
    grammarFocus: 'Nouns, Determiners & Pronouns',
    summary: 'Nắm chắc các đuôi Danh từ (-tion, -ment, -ance, -ee, -er...), vị trí cụm danh từ (HĐT + Adj + N) và bảng phân loại đại từ (Nhân xưng làm S/O, Tính từ sở hữu, Đại từ sở hữu, Đại từ phản thân).',
    threeStepsGuide: [
      'Bước 1: Nhìn trước và sau chỗ trống để xác định từ loại cần điền (Ví dụ: giữa Hạn định từ "the/a/an/my" và Giới từ "of/in" -> Chọn Danh từ).',
      'Bước 2: Phân biệt đuôi Danh từ chỉ người (-er, -or, -ant...) và chỉ sự vật/hành động (-tion, -ment...).',
      'Bước 3: Với Đại từ: S + V + O; Tính từ sở hữu + Noun; Đại từ sở hữu = Tính từ sở hữu + Noun.'
    ],
    theorySections: [
      {
        title: 'I. Đuôi Danh từ thường gặp trong TOEIC',
        content: 'Ghi nhớ các hậu tố phổ biến giúp nhận biết danh từ nhanh chóng:',
        tableHeaders: ['Loại danh từ', 'Hậu tố (Suffixes)', 'Ví dụ thực tế'],
        tableRows: [
          ['Đuôi chỉ người', '-er, -or, -ist, -ian, -ee, -ant, -ent', 'employer, director, specialist, technician, trainee, assistant'],
          ['Đuôi thường gặp', '-tion, -sion, -ment, -ance, -ence, -ness, -ity, -ship', 'attention, shipment, attendance, effectiveness, safety, partnership'],
          ['Đuôi đặc biệt (Trông giống Adj)', '-ive, -al', 'representative (người đại diện), executive (cấp quản lý), proposal (đề xuất), approval (sự phê duyệt)']
        ]
      },
      {
        title: 'II. Bảng Đại từ & Tính từ sở hữu',
        content: 'Phân loại chi tiết 5 dạng đại từ:',
        tableHeaders: ['S (Chủ ngữ)', 'O (Tân ngữ)', 'Tính từ sở hữu (+N)', 'Đại từ sở hữu', 'Đại từ phản thân'],
        tableRows: [
          ['I', 'Me', 'My', 'Mine', 'Myself'],
          ['You', 'You', 'Your', 'Yours', 'Yourself / Yourselves'],
          ['We', 'Us', 'Our', 'Ours', 'Ourselves'],
          ['They', 'Them', 'Their', 'Theirs', 'Themselves'],
          ['He / She / It', 'Him / Her / It', 'His / Her / Its', 'His / Hers / Its', 'Himself / Herself / Itself']
        ]
      }
    ],
    questions: [
      {
        id: 301,
        part: 'Part 5',
        questionText: 'The manager requested additional _______ before making a final decision.',
        options: [
          { id: 'A', text: 'inform' },
          { id: 'B', text: 'informative' },
          { id: 'C', text: 'information' },
          { id: 'D', text: 'informing' }
        ],
        correctAnswer: 'C',
        grammarCategory: 'Từ loại Danh từ',
        explanation: 'Sau tính từ "additional" cần một Danh từ đóng vai trò tân ngữ -> information (sự thông tin). Đáp án C.',
        translation: 'Quản lý đã yêu cầu thêm thông tin trước khi đưa ra quyết định cuối cùng.'
      },
      {
        id: 302,
        part: 'Part 5',
        questionText: 'The company received several _______ regarding the recent price increase.',
        options: [
          { id: 'A', text: 'complaint' },
          { id: 'B', text: 'complaining' },
          { id: 'C', text: 'complaints' },
          { id: 'D', text: 'complained' }
        ],
        correctAnswer: 'C',
        grammarCategory: 'Danh từ số nhiều',
        explanation: 'Từ định lượng "several" đi với Danh từ đếm được số nhiều -> complaints. Đáp án C.',
        translation: 'Công ty đã nhận được một số phàn nàn liên quan đến việc tăng giá gần đây.'
      },
      {
        id: 303,
        part: 'Part 5',
        questionText: 'The CEO prepared the presentation _______ because her assistant was out of the office.',
        options: [
          { id: 'A', text: 'she' },
          { id: 'B', text: 'her' },
          { id: 'C', text: 'herself' },
          { id: 'D', text: 'hers' }
        ],
        correctAnswer: 'C',
        grammarCategory: 'Đại từ phản thân',
        explanation: 'Đại từ phản thân "herself" đứng cuối mệnh đề để nhấn mạnh chủ ngữ tự mình làm mà không có trợ giúp -> herself. Đáp án C.',
        translation: 'Giám đốc điều hành đã tự mình chuẩn bị bài thuyết trình vì trợ lý của cô ấy không có ở văn phòng.'
      }
    ]
  },
  {
    id: 4,
    title: 'Lesson 4: Tính từ, Trạng từ',
    subtitle: 'Vị trí Tính từ & Trạng từ, So sánh và các trạng từ đặc biệt',
    pageRange: 'Trang 54 - 67',
    grammarFocus: 'Adjectives, Adverbs & Comparison',
    summary: 'Hiểu rõ đuôi Adj (-able, -ive, -al, -ous...) & Adv (-ly), chức năng vị trí trong câu (Adj đứng trước N, sau Linking Verb; Adv bổ nghĩa V, Adj, Adv), công thức So sánh hơn/nhất.',
    threeStepsGuide: [
      'Bước 1: Xác định thành phần cần bổ nghĩa. Nếu bổ nghĩa cho Danh từ -> Chọn Tính từ.',
      'Bước 2: Nếu bổ nghĩa cho Động từ, Tính từ, Trạng từ khác hoặc cả câu -> Chọn Trạng từ.',
      'Bước 3: Chú ý các cặp trạng từ dễ nhầm lẫn: hard / hardly (hầu như không), late / lately (gần đây), near / nearly (gần như).'
    ],
    theorySections: [
      {
        title: 'I. Vị trí & Đuôi của Tính từ (Adjective)',
        content: 'Đuôi phổ biến: -able/ible, -ful, -ive, -al, -ous, -less, -ic (affordable, helpful, productive, financial, various, careless). N + "ly" = Adj (costly, friendly, timely, weekly).',
        tableHeaders: ['Vị trí Tính từ', 'Công thức', 'Ví dụ'],
        tableRows: [
          ['Bổ nghĩa trực tiếp cho N', 'Adj + N', 'durable furniture, efficient process'],
          ['Sau Linking Verb', 'S + be/become/stay/remain/look/seem + Adj', 'The manager has become careful.'],
          ['Bổ nghĩa cho Tân ngữ', 'keep / find / make / consider + O + Adj', 'The mechanics found the car defective. / News made her happy.']
        ]
      },
      {
        title: 'II. Vị trí & Chức năng của Trạng từ (Adverb)',
        content: 'Trạng từ KHÔNG bổ nghĩa cho Danh từ. Đuôi phổ biến là Adj + -ly = Adv.',
        tableHeaders: ['Chức năng Trạng từ', 'Cấu trúc', 'Ví dụ'],
        tableRows: [
          ['Bổ nghĩa cho Động từ', 'Adv + V  hoặc  V (+O) + Adv', 'He usually eats dinner quickly. / Check carefully.'],
          ['Bổ nghĩa cho Tính từ', 'Adv + Adj', 'The project was highly successful.'],
          ['Bổ nghĩa cho Trạng từ khác', 'Adv + Adv', 'She runs very slowly.'],
          ['Bổ nghĩa cho cả mệnh đề', 'Adv, + Mệnh đề (S + V)', 'Fortunately, the flight was on time.']
        ]
      }
    ],
    questions: [
      {
        id: 401,
        part: 'Part 5',
        questionText: 'The board was impressed by the _______ presentation given by the marketing team.',
        options: [
          { id: 'A', text: 'impress' },
          { id: 'B', text: 'impressed' },
          { id: 'C', text: 'impressive' },
          { id: 'D', text: 'impressively' }
        ],
        correctAnswer: 'C',
        grammarCategory: 'Từ loại Tính từ',
        explanation: 'Đứng giữa mạo từ "the" và danh từ "presentation" cần một Tính từ bổ nghĩa cho danh từ -> impressive (ấn tượng). Đáp án C.',
        translation: 'Ban giám đốc đã rất ấn tượng bởi bài thuyết trình đầy ấn tượng do đội ngũ tiếp thị đưa ra.'
      },
      {
        id: 402,
        part: 'Part 5',
        questionText: 'The technician completed the installation _______.',
        options: [
          { id: 'A', text: 'careful' },
          { id: 'B', text: 'carefully' },
          { id: 'C', text: 'care' },
          { id: 'D', text: 'caring' }
        ],
        correctAnswer: 'B',
        grammarCategory: 'Từ loại Trạng từ',
        explanation: 'Đứng sau cụm V + O "completed the installation" cần một Trạng từ bổ nghĩa cho hành động completed -> carefully. Đáp án B.',
        translation: 'Kỹ thuật viên đã hoàn thành việc lắp đặt một cách cẩn thận.'
      }
    ]
  },
  {
    id: 5,
    title: 'Lesson 5: Giới từ, Liên từ',
    subtitle: 'Phân biệt Giới từ & Liên từ, Mệnh đề trạng ngữ & Mệnh đề quan hệ',
    pageRange: 'Trang 68 - 89',
    grammarFocus: 'Prepositions, Conjunctions & Clauses',
    summary: 'Phân biệt điểm khác nhau cốt lõi: Liên từ + Mệnh đề (S+V) vs Giới từ + Cụm danh từ / V-ing. Thuộc nằm lòng các cặp từ trùng nghĩa (because vs because of, although vs despite).',
    threeStepsGuide: [
      'Bước 1: Xác định phía sau chỗ trống là Mệnh đề (S+V) hay Cụm danh từ (Noun Phrase) / V-ing.',
      'Bước 2: Nếu là Mệnh đề -> Cần Liên từ (Now that, Although, Because, While, As long as...).',
      'Bước 3: Nếu là Cụm N / V-ing -> Cần Giới từ (Because of, Due to, Despite, In spite of, During, Prior to...).'
    ],
    theorySections: [
      {
        title: 'I. Bảng so sánh Giới từ vs Liên từ song song nghĩa',
        content: 'Đây là dạng bài xuất hiện nhiều nhất trong TOEIC Part 5 & 6:',
        tableHeaders: ['Ý nghĩa', 'Giới từ (+ N / V-ing)', 'Liên từ (+ S + V)'],
        tableRows: [
          ['Bởi vì / Do', 'Because of, Due to, Owing to, On account of', 'Because, Since, As, Now that'],
          ['Mặc dù / Mặc cho', 'Despite, In spite of, Notwithstanding', 'Although, Though, Even though, Even if'],
          ['Trong khi', 'During (trong khoảng thời gian)', 'While (trong khi S + V)'],
          ['Trước khi', 'Prior to, Before', 'Before'],
          ['Ngoài ra / Bên cạnh', 'In addition to, Besides', 'Furthermore, Moreover (Trạng từ liên kết)']
        ]
      }
    ],
    questions: [
      {
        id: 501,
        part: 'Part 5',
        questionText: 'The sales team worked overtime, _______ they were able to meet the quarterly target.',
        options: [
          { id: 'A', text: 'but' },
          { id: 'B', text: 'so' },
          { id: 'C', text: 'although' },
          { id: 'D', text: 'because' }
        ],
        correctAnswer: 'B',
        grammarCategory: 'Liên từ đẳng lập',
        explanation: 'Liên từ "so" (cho nên/vì vậy) chỉ kết quả phù hợp logic: Nhóm bán hàng làm thêm giờ, nên họ đã đạt chỉ tiêu quý. Đáp án B.',
        translation: 'Đội ngũ bán hàng đã làm thêm giờ, vì vậy họ đã đạt được mục tiêu của quý.'
      },
      {
        id: 502,
        part: 'Part 5',
        questionText: '_______ higher than average ticket prices, every performance of Aiden North’s new play is sold out for the next six months.',
        options: [
          { id: 'A', text: 'Throughout' },
          { id: 'B', text: 'Except for' },
          { id: 'C', text: 'Despite' },
          { id: 'D', text: 'Prior to' }
        ],
        correctAnswer: 'C',
        grammarCategory: 'Giới từ chỉ nhượng bộ',
        explanation: 'Phía sau chỗ trống là cụm danh từ "higher than average ticket prices" -> Cần giới từ chỉ sự nhượng bộ "Despite" (mặc dù). Đáp án C.',
        translation: 'Mặc dù giá vé cao hơn mức trung bình, mọi buổi diễn trong vở kịch mới của Aiden North đều bán hết vé trong 6 tháng tới.'
      }
    ]
  },
  {
    id: 6,
    title: 'Lesson 6: Thực hành Part 5 (Actual Test 1)',
    subtitle: 'Đề thi thực hành tổng hợp Part 5 chuẩn cấu trúc TOEIC',
    pageRange: 'Trang 90 - 98',
    grammarFocus: 'Part 5 Full Review Test',
    summary: 'Rèn luyện phản xạ làm bài Part 5 với 30 câu hỏi thực tế. Áp dụng quy tắc 30s/câu, chia cụm S-V-O-C-M và loại trừ phương án sai.',
    theorySections: [
      {
        title: 'Mục tiêu Part 5 trong khóa Submarine',
        content: 'Mục tiêu đạt 24/30 câu Part 5. Cần phân bổ thời gian hợp lý: tối đa 30 giây cho mỗi câu.',
        bulletPoints: [
          '30 câu hỏi (từ câu 101 đến câu 130).',
          'Nội dung: Từ loại (Word Form), Chia động từ (Verb Tense/Voice), Đại từ, Giới từ, Liên từ và Từ vựng.',
          'Nguyên tắc vàng: Không tra từ điển ở lần làm đầu tiên; bấm giờ chuẩn 15 phút.'
        ]
      }
    ],
    questions: [
      {
        id: 601,
        part: 'Part 5',
        questionText: '101. The all-new Amore sports sedan is engineered for maximum reliability _______ gas mileage.',
        options: [
          { id: 'A', text: 'so' },
          { id: 'B', text: 'but' },
          { id: 'C', text: 'and' },
          { id: 'D', text: 'nor' }
        ],
        correctAnswer: 'C',
        grammarCategory: 'Liên từ',
        explanation: 'Nối 2 danh từ có cùng tính chất tích cực "maximum reliability" (độ tin cậy tối đa) VÀ "gas mileage" (mức tiết kiệm nhiên liệu) -> Dùng "and". Đáp án C.',
        translation: 'Mẫu xe thể thao Amore hoàn toàn mới được thiết kế để đạt độ tin cậy tối đa và tiết kiệm nhiên liệu.'
      },
      {
        id: 602,
        part: 'Part 5',
        questionText: '102. The staff was grateful for the _______ that Mr. Schuller distributed at the meeting.',
        options: [
          { id: 'A', text: 'information' },
          { id: 'B', text: 'informed' },
          { id: 'C', text: 'informs' },
          { id: 'D', text: 'inform' }
        ],
        correctAnswer: 'A',
        grammarCategory: 'Từ loại Danh từ',
        explanation: 'Sau mạo từ "the" cần một Danh từ -> information. Đáp án A.',
        translation: 'Các nhân viên rất biết ơn về thông tin mà ông Schuller đã phát tại cuộc họp.'
      },
      {
        id: 603,
        part: 'Part 5',
        questionText: '103. The next meeting of the planning committee will be held _______ at 2 P.M.',
        options: [
          { id: 'A', text: 'barely' },
          { id: 'B', text: 'closely' },
          { id: 'C', text: 'evenly' },
          { id: 'D', text: 'promptly' }
        ],
        correctAnswer: 'D',
        grammarCategory: 'Từ vựng Trạng từ',
        explanation: 'Trạng từ "promptly" đứng trước thời gian mang nghĩa "đúng giờ / chính xác lúc" -> promptly at 2 P.M. Đáp án D.',
        translation: 'Cuộc họp tiếp theo của ban kế hoạch sẽ được tổ chức đúng 2 giờ chiều.'
      }
    ]
  },
  {
    id: 7,
    title: 'Lesson 7: Part 6 - Hoàn thành đoạn văn',
    subtitle: 'Kỹ năng làm Part 6: Từ loại, Chia động từ, Từ vựng & Điền câu',
    pageRange: 'Trang 99 - 124',
    grammarFocus: 'Part 6 Strategies & Contextual Logic',
    summary: 'Part 6 bao gồm 4 đoạn văn (16 câu hỏi). Tìm hiểu 4 dạng câu hỏi cốt lõi và kỹ thuật liên kết câu/ngữ cảnh để đạt mục tiêu 12/16 câu.',
    theorySections: [
      {
        title: 'I. Cấu trúc & Dạng câu hỏi Part 6',
        content: 'Part 6 gồm 4 đoạn văn (Email, Thông báo, Quảng cáo, Hướng dẫn...), mỗi đoạn 4 câu hỏi:',
        tableHeaders: ['Dạng câu hỏi', 'Dấu hiệu', 'Cách làm'],
        tableRows: [
          ['1. Từ loại', '4 đáp án cùng gốc từ, khác đuôi', 'Quan sát trước/sau chỗ trống, chia cụm S-V-O-C-M.'],
          ['2. Ngữ pháp (Chia V)', '4 động từ chia ở thì/dạng khác nhau', 'Xác định câu đã có V chính chưa, xét thì và chủ động/bị động.'],
          ['3. Từ vựng', '4 đáp án cùng từ loại nhưng khác nghĩa', 'Đọc hiểu câu chứa chỗ trống, dịch nghĩa ghép thử đáp án.'],
          ['4. Điền câu vào đoạn', '4 đáp án là 4 câu hoàn chỉnh', 'Đọc hiểu câu trước và sau chỗ trống, tìm mối liên kết logic/từ nối.']
        ]
      }
    ],
    questions: [
      {
        id: 701,
        part: 'Part 6',
        contextText: `Questions 131–134 refer to the following flyer.

Look to Riessler Landscaping for your Garden Needs
Riessler Landscaping has everything you need to create your dream garden. We will listen to your ideas and offer suggestions that match your gardening desires. (131)_______. The nursery here at Riessler Landscaping includes plants of many varieties and sizes that burst with eye-catching colors year-round. You are guaranteed to find something that will add (132)_______ to your garden. We are (133)_______ equipped to construct small ponds or other water features. And as our name suggests, we can take on more ambitious landscaping projects—whatever you need! With more than 40 years in the landscape-design business, (134)_______ expertise is unmatched.`,
        questionText: 'Choose the best sentence for blank (131):',
        options: [
          { id: 'A', text: 'Staff members have written articles for the local newspaper.' },
          { id: 'B', text: 'Installing lights can enhance the effect of a well-designed garden.' },
          { id: 'C', text: 'Local competitors cannot beat the prices we charge.' },
          { id: 'D', text: 'Riessler Landscaping’s goal is to make your vision a reality.' }
        ],
        correctAnswer: 'D',
        grammarCategory: 'Điền câu vào đoạn văn',
        explanation: 'Câu liền trước nói về việc lắng nghe ý tưởng và gợi ý cho mong muốn sân vườn của khách hàng -> Câu D "Mục tiêu của Riessler Landscaping là biến tầm nhìn của bạn thành hiện thực" nối tiếp hoàn hảo. Đáp án D.',
        translation: 'Mục tiêu của Riessler Landscaping là biến tầm nhìn của bạn thành hiện thực.'
      },
      {
        id: 702,
        part: 'Part 6',
        contextText: 'Refer to flyer above for blank (132): "...will add (132)_______ to your garden."',
        questionText: 'Choose the best word for blank (132):',
        options: [
          { id: 'A', text: 'years' },
          { id: 'B', text: 'space' },
          { id: 'C', text: 'beauty' },
          { id: 'D', text: 'moisture' }
        ],
        correctAnswer: 'C',
        grammarCategory: 'Từ vựng danh từ',
        explanation: 'Cần một danh từ mang nghĩa tích cực "thêm vẻ đẹp vào khu vườn của bạn" -> beauty. Đáp án C.',
        translation: 'Bạn chắc chắn sẽ tìm thấy thứ gì đó giúp thêm vẻ đẹp cho khu vườn của mình.'
      }
    ]
  },
  {
    id: 8,
    title: 'Lesson 8: Part 7 - Giới thiệu Part 7 TOEIC Reading',
    subtitle: 'Chiến thuật đọc hiểu: Ý chính, Chi tiết, Suy luận, Từ đồng nghĩa & Chèn câu',
    pageRange: 'Trang 125 - 151',
    grammarFocus: 'Part 7 Reading Comprehension Strategies',
    summary: 'Part 7 chiếm 54 câu (29 câu đoạn đơn + 25 câu đoạn đôi/ba). Học kỹ 6 dạng câu hỏi và phương pháp scan/skim từ khóa để tối ưu thời gian.',
    theorySections: [
      {
        title: 'I. Các dạng câu hỏi phổ biến trong Part 7',
        content: 'Nắm vững chiến thuật tiếp cận từng loại câu hỏi:',
        tableHeaders: ['Dạng câu hỏi', 'Dấu hiệu nhận biết', 'Cách làm hiệu quả'],
        tableRows: [
          ['1. Câu hỏi ý chính', 'What is the article about? / Purpose of email?', 'Đọc 1-2 câu đầu của từng đoạn để nắm nội dung tổng quát.'],
          ['2. Câu hỏi chi tiết', 'Wh-word + Keyword(s) trong bài', 'Xác định Keyword (Danh từ/Động từ), scan vị trí trong bài, chú ý đồng nghĩa (paraphrase).'],
          ['3. Câu hỏi suy luận', 'What is implied/inferred/most likely true?', 'Kết hợp đọc hiểu câu chi tiết và loại trừ phương án sai.'],
          ['4. Từ đồng nghĩa', 'Word "X" in paragraph Y is closest in meaning to...', 'Đọc lại câu chứa từ đó, thay thế 4 phương án vào ngữ cảnh.'],
          ['5. Câu hỏi hàm ý', 'At 2:15, what does Mark mean when he writes "..."', 'Đọc 1-2 câu trước câu thoại trong tin nhắn chat để hiểu ngữ cảnh.'],
          ['6. Chèn câu', 'Positions marked [1], [2], [3], [4]', 'Dịch câu cần chèn, tìm từ liên kết (however, this issue...) rồi ghép thử.']
        ]
      }
    ],
    questions: [
      {
        id: 801,
        part: 'Part 7',
        contextText: `Questions 147-148 refer to the following sign.

Galloway Office Park
Building 1: Harris Toddman MD, Lansin Diagnostic Labs, Smiley Dental Offices
Building 2: Freel Primary Care Physicians, Rally Star Physical Therapy Associates
Building 3: Lee and Associates Internists, Kare Medical Services
Building 4: Lurie Pharmaceuticals
No Truck Access | No Soliciting | No Trespassing`,
        questionText: '147. Where would the sign most likely be found?',
        options: [
          { id: 'A', text: 'On an office desk' },
          { id: 'B', text: 'In a hospital waiting room' },
          { id: 'C', text: 'In the lobby of a real estate agency' },
          { id: 'D', text: 'Near the entrance of an office complex' }
        ],
        correctAnswer: 'D',
        grammarCategory: 'Câu hỏi suy luận',
        explanation: 'Biển hiệu liệt kê các tòa nhà 1, 2, 3, 4 trong "Galloway Office Park" kèm quy định giao thông -> Thường đặt gần lối vào khu phức hợp văn phòng. Đáp án D.',
        translation: 'Biển báo này có khả năng cao nhất được tìm thấy ở đâu? -> Gần lối vào của một khu phức hợp văn phòng.'
      },
      {
        id: 802,
        part: 'Part 7',
        contextText: 'Refer to Galloway Office Park sign above.',
        questionText: '148. What type of businesses are listed on the sign?',
        options: [
          { id: 'A', text: 'Health care' },
          { id: 'B', text: 'Legal services' },
          { id: 'C', text: 'Manufacturing' },
          { id: 'D', text: 'Finance' }
        ],
        correctAnswer: 'A',
        grammarCategory: 'Câu hỏi chi tiết',
        explanation: 'Các tên niêm yết bao gồm MD, Diagnostic Labs, Dental, Physicians, Medical Services, Pharmaceuticals -> Đều thuộc lĩnh vực Y tế / Chăm sóc sức khỏe (Health care). Đáp án A.',
        translation: 'Các loại hình kinh doanh nào được liệt kê trên biển báo? -> Chăm sóc sức khỏe.'
      }
    ]
  },
  {
    id: 9,
    title: 'Lesson 9: Part 7 - Thực hành Part 7 Đoạn Đôi',
    subtitle: 'Kỹ năng xử lý bài đọc Đoạn đôi (Double Passages)',
    pageRange: 'Trang 152 - 179',
    grammarFocus: 'Double Passage Cross-Referencing',
    summary: 'Luyện tập kỹ năng liên kết thông tin giữa 2 văn bản (Email + Survey, Web page + Letter, Brochure + Email) để trả lời các câu hỏi kết hợp.',
    theorySections: [
      {
        title: 'Mẹo làm bài Đoạn Đôi',
        content: 'Thường có 1-2 câu hỏi yêu cầu KẾT HỢP thông tin từ cả 2 văn bản:',
        bulletPoints: [
          'Đọc tiêu đề và mối quan hệ giữa 2 văn bản (Ví dụ: Văn bản 1 là Email thông báo, Văn bản 2 là Bảng khảo sát).',
          'Câu hỏi 1-2 thường nằm ở Văn bản 1; Câu hỏi 3-4 thường yêu cầu nối dữ liệu giữa Văn bản 1 và Văn bản 2.',
          'Chú ý các dữ liệu đối chiếu như Tên người, Ngày tháng, Giá tiền, Địa điểm.'
        ]
      }
    ],
    questions: [
      {
        id: 901,
        part: 'Part 7',
        contextText: `Đoạn 1: Refer to the following e-mail and survey form.

Email from Madalyn Kerluke (Karabel Industries):
"We sent the four flavours that we considered to be the best for our ice-cream taste test... But we should never be sending out samples that are getting scores lower than 3 in the taste category... There is one flavour we may be able to work with if we make a few adjustments..."

Survey Form (Participant 54):
Lemon: Taste 2 | Texture 3
Mango: Taste 3 | Texture 3
Salted Caramel: Taste 2 | Texture 1
Peanut Brittle: Taste 3 | Texture 4 | Comment: "I think Peanut Brittle has the most potential, but it’s missing something..."`,
        questionText: '1.4. Based on the survey form, what flavor will Karabel Industries most likely make adjustments to?',
        options: [
          { id: 'A', text: 'Lemon' },
          { id: 'B', text: 'Mango' },
          { id: 'C', text: 'Salted Caramel' },
          { id: 'D', text: 'Peanut Brittle' }
        ],
        correctAnswer: 'D',
        grammarCategory: 'Câu hỏi kết hợp 2 đoạn',
        explanation: 'Trong Email nói có 1 hương vị có thể điều chỉnh theo gợi ý của người thử nghiệm. Bảng khảo sát và comment chỉ ra Peanut Brittle có tiềm năng nhất nhưng cần điều chỉnh thêm sốt sô-cô-la/brownie. Đáp án D.',
        translation: 'Dựa trên mẫu khảo sát, Karabel Industries có khả năng cao nhất sẽ điều chỉnh hương vị nào? -> Peanut Brittle.'
      }
    ]
  },
  {
    id: 10,
    title: 'Lesson 10: Part 7 - Thực hành Part 7 Đoạn Ba',
    subtitle: 'Kỹ năng xử lý bài đọc Đoạn ba (Triple Passages)',
    pageRange: 'Trang 180 - 215',
    grammarFocus: 'Triple Passage Synthesis',
    summary: 'Đoạn ba gồm 3 văn bản liên quan (ví dụ: Email yêu cầu + Email phản hồi + Hóa đơn receipt). Luyện tập tìm mối liên hệ chuỗi 3 bước.',
    theorySections: [
      {
        title: 'Cấu trúc bài Đoạn Ba trong đề thi TOEIC',
        content: 'Bao gồm 3 bài đọc x 5 câu hỏi = 15 câu hỏi tổng cộng trong Part 7:',
        bulletPoints: [
          'Văn bản 1: Thường là đề nghị / đơn hàng / thông báo ban đầu.',
          'Văn bản 2: Phản hồi hoặc xác nhận từ bên thứ hai.',
          'Văn bản 3: Hóa đơn, lịch trình, báo cáo hoặc đánh giá kết quả.',
          'Chiến thuật: Đọc lướt cả 3 tiêu đề trước khi đọc câu hỏi để biết cấu trúc thông tin.'
        ]
      }
    ],
    questions: [
      {
        id: 1001,
        part: 'Part 7',
        contextText: `Đoạn 1: Email 1 từ Akihito Nakashima hỏi về hóa đơn chi tiết cho đơn hàng B19849.
Đoạn 2: Email 2 từ Cameron Higgins (Fowler Office Supplies) xác nhận gửi hóa đơn và gợi ý: "I noticed that included in each of your last few orders was an identical order for ten of a particular item. You should know that we will reduce the price for that item by 5% if you mark this as a recurring order."
Đoạn 3: Receipt for Order B19849:
- Printer paper: $8.00 / 500 sheets | Quantity: 10 | Total: $80.00
- Toner (black): $50.00 | Qty: 1
- Gel pens: $5.00 | Qty: 3
- Staples: $3.50 | Qty: 2`,
        questionText: '1.3. For what item does Mr. Higgins suggest that Mr. Nakashima select "Recurring Order"?',
        options: [
          { id: 'A', text: 'Printer paper' },
          { id: 'B', text: 'Toner' },
          { id: 'C', text: 'Gel pens' },
          { id: 'D', text: 'Staples' }
        ],
        correctAnswer: 'A',
        grammarCategory: 'Câu hỏi kết hợp 3 đoạn',
        explanation: 'Email 2 nói ông Higgins thấy trong vài đơn hàng gần đây ông Nakashima đều đặt mua 10 cái của cùng một mặt hàng. Nhìn vào Hóa đơn (Đoạn 3), mặt hàng có số lượng 10 là "Printer paper" (Giấy in). Đáp án A.',
        translation: 'Đối với mặt hàng nào ông Higgins gợi ý ông Nakashima chọn "Đặt hàng định kỳ"? -> Giấy in (Printer paper).'
      }
    ]
  },
  {
    id: 11,
    title: 'Lesson 11: Luyện đề Part 5 & Part 6',
    subtitle: 'Đề luyện tập tổng hợp câu hỏi ngắn & hoàn thành đoạn văn',
    pageRange: 'Trang 216 - 233',
    grammarFocus: 'Speed & Accuracy Drill',
    summary: 'Tổng ôn luyện Part 5 và Part 6 dưới áp lực thời gian. Tăng tốc độ giải đề, nhận diện bẫy ngữ pháp và từ vựng nâng cao.',
    theorySections: [
      {
        title: 'Mẹo bứt phá tốc độ Part 5 & 6',
        content: 'Tiết kiệm thời gian bằng cách phân loại nhanh câu hỏi:',
        bulletPoints: [
          'Câu hỏi từ loại / ngữ pháp thuần túy: Không cần dịch cả câu, chỉ nhìn trước/sau chỗ trống (khoảng 10-15s/câu).',
          'Câu hỏi từ vựng / liên từ / điền câu: Cần dịch hiểu ngữ cảnh chính xác.'
        ]
      }
    ],
    questions: [
      {
        id: 1101,
        part: 'Part 5',
        questionText: 'On Saturday, the Edbridge Orchestra will _______ a new work by local composer Nina Borstein.',
        options: [
          { id: 'A', text: 'make' },
          { id: 'B', text: 'operate' },
          { id: 'C', text: 'perform' },
          { id: 'D', text: 'fulfill' }
        ],
        correctAnswer: 'C',
        grammarCategory: 'Từ vựng Động từ',
        explanation: 'Dàn nhạc giao hưởng (Orchestra) sẽ "trình diễn" (perform) một tác phẩm mới -> perform. Đáp án C.',
        translation: 'Vào thứ Bảy, Dàn nhạc Edbridge sẽ trình diễn một tác phẩm mới của nhạc sĩ địa phương Nina Borstein.'
      },
      {
        id: 1102,
        part: 'Part 5',
        questionText: 'It is important to be especially _______ when in the company of new clients.',
        options: [
          { id: 'A', text: 'polite' },
          { id: 'B', text: 'politely' },
          { id: 'C', text: 'politest' },
          { id: 'D', text: 'politeness' }
        ],
        correctAnswer: 'A',
        grammarCategory: 'Từ loại Tính từ',
        explanation: 'Cấu trúc "It is + adj + to V" hoặc sau động từ "be" cần một Tính từ -> polite (lịch sự). Đáp án A.',
        translation: 'Điều quan trọng là phải đặc biệt lịch sự khi tiếp xúc với các khách hàng mới.'
      }
    ]
  },
  {
    id: 12,
    title: 'Lesson 12: Luyện đề Part 7 Đoạn Đơn',
    subtitle: 'Luyện tập các dạng văn bản Quảng cáo, Thông báo, Email',
    pageRange: 'Trang 234 - 261',
    grammarFocus: 'Single Passage Mastery',
    summary: 'Chuyên luyện 10 bài đọc đoạn đơn. Nâng cao tốc độ định vị từ khóa và loại trừ phương án gây nhiễu.',
    theorySections: [
      {
        title: 'Kỹ thuật định vị từ khóa (Scanning)',
        content: 'Khi gặp câu hỏi chi tiết:',
        bulletPoints: [
          'Tìm tên riêng viết hoa, số tiền, ngày tháng, thời gian trong câu hỏi.',
          'Liếc nhanh mắt qua đoạn văn để tìm vị trí xuất hiện của từ khóa.',
          'Đọc kỹ câu chứa từ khóa và câu ngay trước/sau nó.'
        ]
      }
    ],
    questions: [
      {
        id: 1201,
        part: 'Part 7',
        contextText: `Bumbleberry Farm (8715 71st Street NW, Stanfurt, Oregon)
Pick your own blueberries!
Bumbleberry Farm is known for its sweet, juicy blueberries... We cater to families, but everyone is welcome!
Enjoy fresh blueberries as a healthy snack, or use them in homemade jams and baked goods. They are also great for adding to your favorite cereal...
Picking season: July 1 to September 15. Open Tuesday through Sunday from 10:00 a.m. to 3:00 p.m.
Admission: $2.00 per person, $2.50 per half liter picked.`,
        questionText: '147. What is indicated about Bumbleberry Farm?',
        options: [
          { id: 'A', text: 'It is open seven days a week.' },
          { id: 'B', text: 'It is family-friendly.' },
          { id: 'C', text: 'It operates a bakery.' },
          { id: 'D', text: 'It offers group discounts.' }
        ],
        correctAnswer: 'B',
        grammarCategory: 'Câu hỏi chi tiết',
        explanation: 'Trong bài có câu "We cater to families, but everyone is welcome!" -> Trang trại thân thiện với gia đình (family-friendly). Đáp án B.',
        translation: 'Điều nào được chỉ ra về Trang trại Bumbleberry? -> Trang trại thích hợp cho gia đình.'
      }
    ]
  },
  {
    id: 13,
    title: 'Lesson 13: Luyện đề Part 7 Đoạn Đôi, Ba',
    subtitle: 'Chiến thuật bứt phá câu hỏi liên kết đa văn bản',
    pageRange: 'Trang 262 - 282',
    grammarFocus: 'Multi-Passage Mastery',
    summary: 'Rèn luyện khả năng xâu chuỗi thông tin giữa Email, Lịch trình, Hợp đồng và Đánh giá khách hàng.',
    theorySections: [
      {
        title: 'Xử lý các bài đọc phức tạp',
        content: 'Cách tiết kiệm thời gian cho bài đọc dài:',
        bulletPoints: [
          'Đọc tiêu đề từng văn bản.',
          'Giải quyết trước các câu hỏi đơn lẻ chỉ hỏi về 1 văn bản.',
          'Dành các câu hỏi liên kết 2-3 văn bản làm sau cùng.'
        ]
      }
    ],
    questions: [
      {
        id: 1301,
        part: 'Part 7',
        contextText: `Passage 1: Email from Liza Pacurar (Editor, Best Design Publications) regarding special issue of Best Design Insights magazine:
"...we will use our alternate printing service, Sklar Press, to meet our tight delivery deadline..."

Passage 2: Email reply from Karine Xu:
"I'm happy with the plan to use Sklar Press to print our magazine's special issue, just as we did last year..."`,
        questionText: '178. In the second e-mail, what is mentioned about Sklar Press?',
        options: [
          { id: 'A', text: 'It specializes in large orders.' },
          { id: 'B', text: 'It used to be owned by Ms. Xu.' },
          { id: 'C', text: 'It has printed issues of Best Design Insights in the past.' },
          { id: 'D', text: 'It is the oldest print service in the region.' }
        ],
        correctAnswer: 'C',
        grammarCategory: 'Câu hỏi chi tiết',
        explanation: 'Trong email 2 cô Xu viết "just as we did last year" (giống như chúng ta đã làm năm ngoái) -> Sklar Press đã từng in các số báo cho Best Design Insights trước đây. Đáp án C.',
        translation: 'Trong e-mail thứ hai, điều gì được đề cập về Sklar Press? -> Nó đã từng in các số báo của Best Design Insights trong quá khứ.'
      }
    ]
  },
  {
    id: 14,
    title: 'Lesson 14: Luyện đề Part 5 & Part 6 nâng cao',
    subtitle: 'Tăng tốc độ tư duy & kiểm soát bẫy từ vựng',
    pageRange: 'Trang 283 - 306',
    grammarFocus: 'Advanced Part 5 & 6 Drills',
    summary: 'Bài tập chọn lọc các câu phân loại điểm số cao (750+ - 900+ TOEIC). Củng cố cụm cố định, thành ngữ thương mại và mệnh đề phụ thuộc.',
    theorySections: [
      {
        title: 'Bẫy thường gặp trong Part 5 & 6',
        content: 'Chú ý các điểm ngữ pháp nâng cao:',
        bulletPoints: [
          'Bẫy từ loại đồng dạng (-ive làm Noun như representative, alternative, initiative).',
          'Bẫy câu điều kiện rút gọn (Provided that = As long as = If).',
          'Bẫy đảo ngữ (Hardly had S + V3 when S + V2).'
        ]
      }
    ],
    questions: [
      {
        id: 1401,
        part: 'Part 5',
        questionText: 'After Ms. Takido finishes _______ presentation, the audience will be permitted to ask questions.',
        options: [
          { id: 'A', text: 'her' },
          { id: 'B', text: 'she' },
          { id: 'C', text: 'hers' },
          { id: 'D', text: 'herself' }
        ],
        correctAnswer: 'A',
        grammarCategory: 'Tính từ sở hữu',
        explanation: 'Trước danh từ "presentation" cần Tính từ sở hữu -> her presentation. Đáp án A.',
        translation: 'Sau khi cô Takido kết thúc bài thuyết trình của mình, khán giả sẽ được phép đặt câu hỏi.'
      }
    ]
  },
  {
    id: 15,
    title: 'Lesson 15: Luyện đề Part 7 Đoạn Đơn chuyên sâu',
    subtitle: 'Thực hành tăng tốc đoạn đơn dưới 2 phút/bài',
    pageRange: 'Trang 307 - 327',
    grammarFocus: 'Speed Reading & Paraphrasing',
    summary: 'Rèn luyện tốc độ đọc hiểu đoạn đơn (Coupon, Notice, Text Message Chain, Memo). Định vị từ đồng nghĩa paraphrase thần tốc.',
    theorySections: [
      {
        title: 'Kỹ thuật chuyển đổi từ đồng nghĩa (Paraphrasing)',
        content: 'TOEIC Part 7 hiếm khi dùng lại từ nguyên bản trong đáp án đúng:',
        tableHeaders: ['Từ trong bài đọc', 'Từ đồng nghĩa trong đáp án đúng'],
        tableRows: [
          ['require no charge / free', 'complimentary / no cost'],
          ['reduce price / 20% off', 'discount / special offer'],
          ['renovate / remodel', 'refurbish / update facility'],
          ['postpone / delay', 'reschedule to a later date']
        ]
      }
    ],
    questions: [
      {
        id: 1501,
        part: 'Part 7',
        contextText: `COUPON
If you love the delicious cheese and crackers served at Truli Cafés, you can now enjoy this popular snack at home! Truli crackers and cheese are now available at major supermarkets.
Save $2.00 on the purchase of ONE box of Truli crackers (any size) when you buy any TWO packages of Truli cheese. Limit one coupon per customer. Expires July 31.`,
        questionText: '148. What is indicated about the coupon?',
        options: [
          { id: 'A', text: 'It can be used more than once.' },
          { id: 'B', text: 'It requires the purchase of another product.' },
          { id: 'C', text: 'It can be used for buying hot drinks.' },
          { id: 'D', text: 'It must be used before July 1.' }
        ],
        correctAnswer: 'B',
        grammarCategory: 'Câu hỏi chi tiết',
        explanation: 'Phiếu giảm giá $2 cho bánh quy giòn khi mua kèm BẤT KỲ 2 gói phô mai Truli -> Yêu cầu mua sản phẩm khác đi kèm (requires the purchase of another product). Đáp án B.',
        translation: 'Điều nào được chỉ ra về phiếu giảm giá? -> Nó yêu cầu phải mua thêm một sản phẩm khác.'
      }
    ]
  },
  {
    id: 16,
    title: 'Lesson 16: Luyện đề Part 7 Đoạn Đôi, Ba nâng cao',
    subtitle: 'Thi thử Part 7 toàn diện - Bứt phá điểm số tối đa 990',
    pageRange: 'Trang 328 - 356',
    grammarFocus: 'Full Exam Simulation',
    summary: 'Bộ đề thi thử cuối khóa Submarine. Kiểm tra lại toàn bộ kỹ năng Đọc hiểu, quản lý thời gian thi thực tế 120 phút.',
    theorySections: [
      {
        title: 'Chiến thuật phân bổ thời gian 120 phút thi TOEIC',
        content: 'Gợi ý phân bổ thời gian chuẩn cho phần thi Reading (75 phút):',
        tableHeaders: ['Phần thi', 'Số câu', 'Thời gian lý tưởng', 'Mục tiêu số câu đúng'],
        tableRows: [
          ['Part 5 (Hoàn thành câu)', '30 câu', '10 - 12 phút (30s/câu)', '24 / 30 câu'],
          ['Part 6 (Hoàn thành đoạn)', '16 câu', '8 - 10 phút', '12 / 16 câu'],
          ['Part 7 Đoạn đơn', '29 câu', '25 - 28 phút', '21 / 29 câu'],
          ['Part 7 Đoạn đôi & ba', '25 câu', '25 - 28 phút', '15 / 25 câu']
        ]
      }
    ],
    questions: [
      {
        id: 1601,
        part: 'Part 7',
        contextText: `Đoạn 1: Email from Ashley Nguyen (General Manager, Surf Bird Beachwear):
"I suggest using the Shoreline Observer paper again. We should hire the same number of workers as last year, but this time, all four should be full-time."

Đoạn 2: Advertisement:
"Surf Bird Beachwear is Hiring for the Summer! ...has openings for four full-time workers... All interviews will be conducted at the Gravel Road store."`,
        questionText: '177. What is suggested about the workers who were hired last year?',
        options: [
          { id: 'A', text: 'They will be rehired this year.' },
          { id: 'B', text: 'They will begin working in May.' },
          { id: 'C', text: 'They lived near Jaxon Shore.' },
          { id: 'D', text: 'They did not all work full-time.' }
        ],
        correctAnswer: 'D',
        grammarCategory: 'Câu hỏi suy luận kết hợp',
        explanation: 'Email 1 ghi "lần này cả 4 người đều phải làm toàn thời gian (full-time)" -> Suy ra năm ngoái họ không phải tất cả đều làm toàn thời gian (môt số làm part-time). Đáp án D.',
        translation: 'Điều gì được gợi ý về những công nhân được thuê vào năm ngoái? -> Họ không phải tất cả đều làm việc toàn thời gian.'
      }
    ]
  }
];
