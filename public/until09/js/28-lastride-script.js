/* 28-lastride-script.js — ❄️ 마지막 퇴근길 대본 데이터 (docs/dev/commute/lastride-script.md 원문 기준)
   사용자가 글만 고치기 쉽게 모든 문자·통화·라디오·속마음·선택지·엔딩 자막을 한 파일에 모음. */
(function () {
    window.LR_SCRIPT = {
        startCard: {
            title: '마지막 퇴근길',
            subtitle: '내일이 오지 않는 저녁, 너에게 가는 길.',
            earphone: '🎧 이어폰을 끼면 더 좋아요',
            meta: '약 7분 · 중간에 멈추지 않아요',
            startBtn: '출발하기'
        },

        prologue: {
            time: '17:52',
            news: [
                '기상청 긴급 발표 — 오늘 밤 자정 전후 기온 급강하',
                '"현재로서는 피할 수 있는 지역이 없다는 것이 전문가들의 공통된 의견입니다."',
                '"시민 여러분께서는 가족과 함께 계시기 바랍니다."'
            ],
            chatTitle: '3팀 (12)',
            chatEvents: [
                { type: 'msg', id: 'kim1', who: '김부장', text: '내일 9시까지 다들 출근하세요', delay: 1200 },
                { type: 'delete', id: 'kim1', text: '김부장님이 메시지를 삭제했습니다.', delay: 3000 },
                { type: 'typing', who: '김부장', dur: 4000 },
                { type: 'msg', who: '김부장', text: '다들 일찍 들어가요.', delay: 900 },
                { type: 'msg', who: '김부장', text: '그동안 고마웠어요.', delay: 1200 },
                { type: 'msg', who: '박대리', text: '부장님도요.', delay: 1000 },
                { type: 'msg', who: '이주임', text: '🙇', delay: 700 },
                { type: 'msg', who: '최사원', text: '내일 뵙…', delay: 900 },
                { type: 'msg', who: '최사원', text: '조심히 들어가세요 다들', delay: 1100 }
            ],
            bfMsg: { who: '♥', text: '퇴근했어?' },
            meAuto: '이제 나가',
            titleCard: {
                title: '마지막 퇴근길',
                sub: '내일이 오지 않는 저녁, 너에게 가는 길.'
            }
        },

        stages: {
            1: {
                name: '시내',
                baseMin: 18 * 60 + 10,
                driveMin: 10,
                dur: 50,
                events: [
                    { at: 0.06, kind: 'radio', text: '…시내 주요 도로가 매우 혼잡합니다. 무리하게 끼어들지 마시고…' },
                    { at: 0.24, kind: 'msg', who: '♥', text: '나 집이야' },
                    { at: 0.44, kind: 'radio', text: '…정부는 오후 6시부로 모든 업무와 수업을 중단하라고…' },
                    { at: 0.60, kind: 'msg', who: '♥', text: '뉴스 봤지' },
                    { at: 0.80, kind: 'msg', who: '♥', text: '길 막히면 천천히 와. 나 어디 안 가' }
                ],
                choice: {
                    id: 'choice1',
                    who: '♥',
                    prompt: '뉴스 봤지',
                    options: [
                        {
                            id: 'normal',
                            label: '응. 지금 갈게.',
                            honest: 0,
                            hesitate: 0,
                            replies: [
                                { type: 'msg', who: '♥', text: '응 기다릴게', delay: 900 }
                            ]
                        },
                        {
                            id: 'honest',
                            label: '봤어… 무서워',
                            honest: 1,
                            hesitate: 2000,
                            replies: [
                                { type: 'typing', who: '♥', dur: 5000 },
                                { type: 'msg', who: '♥', text: '괜찮아', delay: 900 },
                                { type: 'msg', who: '♥', text: '아니 괜찮을 거야', delay: 1100 },
                                { type: 'msg', who: '♥', text: '일단 와. 와서 얘기하자', delay: 1100 }
                            ]
                        },
                        {
                            id: 'pretend',
                            label: '또 과장이겠지 ㅋㅋ 작년에도 그랬잖아',
                            honest: 0,
                            hesitate: 0,
                            replies: [
                                { type: 'msg', who: '♥', text: '그치 ㅎㅎ', delay: 900 },
                                { type: 'msg', who: '♥', text: '그래도 따뜻하게 하고 와', delay: 1100 }
                            ]
                        }
                    ]
                }
            },

            2: {
                name: '외곽',
                baseMin: 19 * 60 + 40,
                driveMin: 10,
                dur: 50,
                events: [
                    { at: 0.08, kind: 'radio', text: '…일부 구간에 차량이 멈춰 서 있습니다. 차를 두고 이동하는 시민들이…' },
                    { at: 0.24, kind: 'msg', who: '♥', text: '라면 물 올려놓을까' },
                    { at: 0.42, kind: 'msg', who: '♥', text: '아 근데 너 오려면 아직 멀었지' },
                    { at: 0.58, kind: 'msg', who: '♥', text: '물 다 졸겠다 ㅎㅎ' },
                    { at: 0.74, kind: 'missed', who: '엄마', text: '부재중 전화' },
                    { at: 0.88, kind: 'missed', who: '엄마', text: '부재중 전화' }
                ],
                choice: {
                    id: 'choice2',
                    who: '엄마',
                    prompt: '부재중 전화 2통',
                    options: [
                        { id: 'call', label: '전화하기', mom: 'call', unlockParents: true },
                        {
                            id: 'text',
                            label: '"나중에 전화할게" 문자',
                            mom: 'text',
                            sendText: '나중에 전화할게',
                            replies: [
                                { type: 'msg', who: '엄마', text: '그래^^ 조심히 다녀', delay: 1000 },
                                { type: 'msg', who: '엄마', text: '사랑해', delay: 900 }
                            ]
                        },
                        { id: 'ignore', label: '그냥 두기', mom: 'ignore' }
                    ],
                    momCall: {
                        who: '엄마',
                        lines: [
                            { who: '엄마', text: '어, 딸.', delay: 1000 },
                            { who: '나', text: '응 엄마. 전화했었어?', delay: 1100 },
                            { who: '엄마', text: '그냥… 밥은 먹었니?', delay: 1300 },
                            { who: '나', text: '응. 먹었어.', delay: 900 },
                            { who: '생각', text: '안 먹었다.', delay: 1100 },
                            { who: '엄마', text: '…그래.', delay: 1100 },
                            { who: '침묵', text: '(2초 조용)', delay: 2000 },
                            { who: '아빠', text: '(멀리서) 운전 중이래? 천천히 가라 그래. 길 미끄럽다.', delay: 1600 },
                            { who: '엄마', text: '아빠가 천천히 가래.', delay: 1100 },
                            { who: '엄마', text: '춥게 다니지 말고. 목도리 했어?', delay: 1200 },
                            { who: '나', text: '했어.', delay: 800 },
                            { who: '엄마', text: '…혹시 올 거면, 문 열어 둘게.', delay: 1500 }
                        ],
                        lastWords: [
                            {
                                id: 'love',
                                label: '엄마, 사랑해.',
                                momLove: true,
                                replies: [
                                    { who: '엄마', text: '…알아. 엄마도.', delay: 1300 },
                                    { who: '엄마', text: '얼른 가 봐. 기다리겠다.', delay: 1200 }
                                ]
                            },
                            {
                                id: 'later',
                                label: '응, 끊을게. 또 전화할게.',
                                momLove: false,
                                replies: [
                                    { who: '엄마', text: '그래. 또 해.', delay: 1100 }
                                ]
                            }
                        ]
                    },
                    ignoreFollowUp: [
                        { who: '엄마', text: '바쁜가 보네. 괜찮아' },
                        { who: '엄마', text: '사랑해 우리 딸' }
                    ]
                }
            },

            3: {
                name: '강 다리',
                baseMin: 21 * 60 + 30,
                driveMin: 10,
                dur: 50,
                radioEvents: [
                    { at: 0.08, kind: 'radio', text: '…강 수면이 얼기 시작했다는 제보가… 지금 이 방송을 듣고 계신 분들…' },
                    { at: 0.30, kind: 'radio', text: '(지지직) …사랑하는 사람과… (지지직 — 끊김)', staticFx: true }
                ],
                routeEvents: {
                    home: [
                        { at: 0.44, kind: 'typingGhost', who: '♥', dur: 3000 },
                        { at: 0.58, kind: 'typingGhost', who: '♥', dur: 2000 },
                        { at: 0.72, kind: 'msg', who: '♥', text: '아니야 조심히 와' },
                        { at: 0.86, kind: 'msg', who: '♥', text: '근데 우리 내일 뭐 할까' }
                    ],
                    shelter: [
                        { at: 0.48, kind: 'msg', who: '♥', text: '거기 사람 엄청 많대' },
                        { at: 0.70, kind: 'msg', who: '♥', text: '나도 가는 중인데 길이 막혔어' }
                    ],
                    parents: [
                        { at: 0.46, kind: 'msg', who: '♥', text: '어머니한테 안부 전해 줘' },
                        { at: 0.64, kind: 'msg', who: '♥', text: '아 나 인사도 한 번 못 드렸네' },
                        { at: 0.84, kind: 'msg', who: '♥', text: '근데 우리 내일 뭐 할까' }
                    ]
                },
                shutter: {
                    title: '시청 지하 대피소',
                    sign: '수용 완료',
                    desc: '내려진 셔터, 눈에 젖은 종이.',
                    thought: '늦었다.',
                    meText: '문 닫았어',
                    replies: [
                        { type: 'typing', who: '♥', dur: 4000 },
                        { type: 'msg', who: '♥', text: '괜찮아', delay: 900 },
                        { type: 'msg', who: '♥', text: '그냥 우리 집으로 와. 나도 돌아갈게', delay: 1200 },
                        { type: 'msg', who: '♥', text: '근데 우리 내일 뭐 할까', delay: 1200 }
                    ]
                },
                choice: {
                    id: 'choice4',
                    who: '♥',
                    prompt: '근데 우리 내일 뭐 할까',
                    options: [
                        {
                            id: 'brunch',
                            label: '늦잠 자고 브런치 가자. 그 계란 맛있는 데',
                            honest: 0,
                            hesitate: 0,
                            replies: [
                                { type: 'msg', who: '♥', text: '거기 줄 한 시간인데 ㅎㅎ', delay: 1000 },
                                { type: 'msg', who: '♥', text: '그래 가자. 내가 줄 설게', delay: 1100 },
                                { type: 'msg', who: '♥', text: '내일', delay: 1100 }
                            ]
                        },
                        {
                            id: 'tomorrow',
                            label: '…내일이 있을까',
                            honest: 1,
                            hesitate: 2000,
                            repliesBase: [
                                { type: 'typing', who: '♥', dur: 6000 },
                                { type: 'msg', who: '♥', text: '몰라', delay: 1000 },
                                { type: 'msg', who: '♥', text: '솔직히 나도 모르겠어', delay: 1200 }
                            ],
                            repliesHonest2: [
                                { type: 'msg', who: '♥', text: '나 사실 아까부터 손이 계속 떨려', delay: 1300 },
                                { type: 'msg', who: '♥', text: '라면도 못 끓였어. 물만 계속 끓이고 있었어', delay: 1400 },
                                { type: 'msg', who: '♥', text: '보고 싶어', delay: 1100 }
                            ],
                            repliesHonest1: [
                                { type: 'msg', who: '♥', text: '그런 말 하지 마', delay: 1100 },
                                { type: 'msg', who: '♥', text: '…있었으면 좋겠다', delay: 1300 }
                            ]
                        },
                        {
                            id: 'together',
                            label: '아무것도 안 해도 돼. 같이만 있자',
                            honest: 0,
                            hesitate: 0,
                            replies: [
                                { type: 'msg', who: '♥', text: '응', delay: 900 },
                                { type: 'msg', who: '♥', text: '그게 제일 좋다', delay: 1100 }
                            ]
                        }
                    ]
                }
            },

            4: {
                name: '마지막 길',
                baseMin: 23 * 60 + 10,
                driveMin: 2,
                dur: 40,
                routeEvents: {
                    home: [
                        { at: 0.14, kind: 'msg', who: '♥', text: '보여? 창밖에 눈' },
                        { at: 0.36, kind: 'msg', who: '♥', text: '엄청 예쁘다' },
                        { at: 0.60, kind: 'msg', who: '♥', text: '불 켜 놓을게. 멀리서도 보이게' }
                    ],
                    shelter: [
                        { at: 0.16, kind: 'msg', who: '♥', text: '나 차가 안 움직여' },
                        { at: 0.34, kind: 'msg', who: '♥', text: '너는?' }
                    ],
                    parents: [
                        { at: 0.18, kind: 'msg', who: '♥', text: '보여? 창밖에 눈' },
                        { at: 0.48, kind: 'msg', who: '♥', text: '도착하면 말해 줘' }
                    ]
                },
                shelterBreakdown: {
                    thought1: '조금만 더. 조금만.',
                    thought2: '…움직이지 않는다.',
                    callFrom: '♥'
                }
            }
        },

        crossroad: {
            baseMin: 20 * 60 + 30,
            radio: '…시청 지하 대피소를 개방했습니다. 다만 수용 인원에 한계가 있어…',
            options: [
                {
                    id: 'shelter',
                    dir: '⬅',
                    label: '시청 대피소',
                    sub: '지하 대피소가 열렸다',
                    sendText: '시청에 대피소 열었대. 너도 그쪽으로 와',
                    replies: [
                        { type: 'typing', who: '♥', dur: 3000 },
                        { type: 'msg', who: '♥', text: '그래', delay: 900 },
                        { type: 'msg', who: '♥', text: '잘 생각했어', delay: 1000 },
                        { type: 'msg', who: '♥', text: '거기서 만나', delay: 1000 }
                    ]
                },
                {
                    id: 'home',
                    dir: '⬆',
                    label: '그의 집',
                    sub: '그가 기다리고 있다',
                    sendText: '가고 있어',
                    replies: [
                        { type: 'msg', who: '♥', text: '응', delay: 900 }
                    ]
                },
                {
                    id: 'parents',
                    dir: '➡',
                    label: '본가',
                    sub: '엄마가 문을 열어 둔다고 했다',
                    requireMomCall: true,
                    sendText: '나 엄마한테 갈게',
                    replies: [
                        { type: 'typingGhost', who: '♥', dur: 6000 },
                        { type: 'typing', who: '♥', dur: 4000 },
                        { type: 'msg', who: '♥', text: '잘했어', delay: 900 },
                        { type: 'msg', who: '♥', text: '진짜로. 잘했어', delay: 1100 },
                        { type: 'msg', who: '♥', text: '거기 있어', delay: 1100 }
                    ]
                }
            ]
        },

        store: {
            baseMin: 22 * 60 + 40,
            title: '불 켜진 편의점',
            desc: '문은 열려 있고 계산대엔 아무도 없다.',
            note: '필요한 거 가져가세요.\n다들 따뜻하게.',
            itemsDefault: [
                { id: 'hotpack', icon: '🔥', label: '핫팩', sub: '주머니가 따뜻해질 것 같다' },
                { id: 'choco', icon: '🍫', label: '그가 좋아하는 초콜릿', sub: '늘 이거만 찾았다' },
                { id: 'none', icon: '🚪', label: '그냥 간다', sub: '서둘러 차로 돌아갔다' }
            ],
            itemsParents: [
                { id: 'hotpack', icon: '🔥', label: '핫팩', sub: '주머니가 따뜻해질 것 같다' },
                { id: 'tangerine', icon: '🍊', label: '아빠가 좋아하는 귤', sub: '겨울마다 식탁에 있었다' },
                { id: 'none', icon: '🚪', label: '그냥 간다', sub: '서둘러 차로 돌아갔다' }
            ],
            thought: '계산대에 천 원짜리를 두고 나왔다.'
        },

        crashThoughts: [
            '괜찮아. 괜찮아.',
            '손이 떨린다.',
            '침착하자.',
            '천천히. 늦어도 돼.',
            '…아니, 늦으면 안 돼.'
        ],

        endings: {
            1: {
                num: '①',
                name: '같은 담요',
                tone: 'warm',
                cuts: [
                    {
                        title: '현관',
                        desc: '복도 눈 위 발자국 한 줄이 문 앞에서 끝남. 문틈으로 노란 빛',
                        lines: [
                            { who: '그', text: '…왔네.' },
                            { who: '나', text: '왔어.' }
                        ]
                    },
                    {
                        title: '난로 앞',
                        desc: '젖은 빨간 장갑 옆에 파란 장갑. 난로 불빛',
                        lines: [
                            { who: '그', text: '손 봐. 얼음이야.' },
                            { who: '지문', text: '주머니 속 핫팩이 그에게 건너간다.', ifItem: 'hotpack' },
                            { who: '그', text: '너 쓰라고 산 거 아니야?', ifItem: 'hotpack' },
                            { who: '나', text: '네 손이 더 차.', ifItem: 'hotpack' },
                            { who: '그', text: '…이거 내가 좋아하는 거.', ifItem: 'choco' },
                            { who: '나', text: '알아.', ifItem: 'choco' }
                        ]
                    },
                    {
                        title: '창가',
                        desc: '머그컵 두 개, 김이 하나로 섞임. 창밖 도시 불빛',
                        lines: [
                            { who: '그', text: '사실… 하루 종일 무서웠어.' },
                            { who: '그', text: '너 오는 동안 계속. 괜찮은 척하는 거 되게 힘들더라.' },
                            { who: '나', text: '알아. 쓰다 지운 거, 다 보였어.' },
                            { who: '지문', text: '(그가 웃다가, 목소리가 갈라진다)' }
                        ]
                    },
                    {
                        title: '꺼지는 도시',
                        desc: '불이 거의 꺼진 도시. 유리에 방 안 스탠드 하나만 비침',
                        lines: [
                            { who: '나', text: '무서워.' },
                            { who: '그', text: '나도.' },
                            { who: '나', text: '…그래도 여기 와서 다행이야.' }
                        ]
                    },
                    {
                        title: '서리',
                        desc: '유리에 서리가 번지고, 입김에 녹은 동그란 자리 두 개가 나란히',
                        lines: []
                    }
                ],
                quote: ['무서웠다.', '그래도 우리는 같은 쪽을 보고 있었다.']
            },

            2: {
                num: '②',
                name: '내일 봐',
                tone: 'quiet',
                cuts: [
                    {
                        title: '현관',
                        desc: '막 벗어 놓은 눈 묻은 부츠, 옆에 슬리퍼 한 켤레가 이쪽을 보고 놓임',
                        lines: [
                            { who: '그', text: '늦었네? 지각.' },
                            { who: '나', text: '길 막혔어.' }
                        ]
                    },
                    {
                        title: '라면',
                        desc: '다 불은 라면 두 그릇, 김은 이미 식음',
                        lines: [
                            { who: '그', text: '다 불었네.' },
                            { who: '나', text: '불은 게 맛있어.' },
                            { who: '지문', text: '식탁 끝에 핫팩 하나.', ifItem: 'hotpack' },
                            { who: '지문', text: '라면 옆에 초콜릿 하나.', ifItem: 'choco' }
                        ]
                    },
                    {
                        title: '냉장고',
                        desc: '자석으로 붙여 둔 바다 엽서와 전시 표 두 장(약속들)',
                        lines: [
                            { who: '그', text: '내일 브런치 먹고, 주말엔 바다 가자.' },
                            { who: '나', text: '다음 달엔 그 전시도.' },
                            { who: '그', text: '예약해 놨어.' },
                            { who: '생각', text: '그는 폰을 보지 않았다.' }
                        ]
                    },
                    {
                        title: '물잔',
                        desc: '물잔 두 개. 하나만 잔물결이 떨림',
                        lines: [
                            { who: '생각', text: '떨고 있다.' },
                            { who: '생각', text: '모른 척하자. 오늘은.' }
                        ]
                    },
                    {
                        title: '그의 폰',
                        desc: '캄캄한 방 탁자 위, 혼자 켜져 있는 폰',
                        phoneDraft: { time: '21:40 · 작성 중', text: '사실 무서워. 너 오는 동안 계속. 근데 너 앞에선 말 못 할 것 같아.' },
                        lines: [
                            { who: '지문', text: '나에게 쓰다 만 글.' }
                        ]
                    },
                    {
                        title: '내 폰',
                        desc: '소파 양 끝에서 따로 빛나는 폰 두 개',
                        phoneDraft: { time: '⏰ 내일 09:00', text: '나도' },
                        lines: [
                            { who: '생각', text: '말하면, 정말 끝인 것 같아서.' },
                            { who: '나', text: '(작게) 잘 자. 내일 봐.' }
                        ]
                    }
                ],
                quote: ['우리는 끝까지 내일을 이야기했다.', '끝내 하지 못한 말은, 각자의 폰 안에 남았다.']
            },

            3: {
                num: '③',
                name: '닿지 않는 길',
                tone: 'cold',
                cuts: [
                    {
                        title: '내 차',
                        desc: '눈에 반쯤 묻힌 차, 희미한 실내등 하나',
                        lines: [
                            { who: '그', text: '어디야.' },
                            { who: '나', text: '시청 다리 끝. 차가 멈췄어.' },
                            { who: '그', text: '나도 멈췄어. 거기서 멀지 않아.' },
                            { who: '그', text: '2.4킬로.' },
                            { who: '지문', text: '(조용)' },
                            { who: '그', text: '걸어갈게.' },
                            { who: '나', text: '오지 마. 밖에 못 걸어. 제발.' },
                            { who: '그', text: '이미 나왔어.' }
                        ]
                    },
                    {
                        title: '그의 차',
                        desc: '문이 열린 채 버려진 차. 발자국이 이쪽으로 걸어옴',
                        mapSteps: ['2.4km', '2.1km', '1.8km'],
                        lines: [
                            { who: '지문', text: '(바람 소리)' },
                            { who: '그', text: '생각보다 할 만해.' },
                            { who: '나', text: '거짓말.' },
                            { who: '그', text: '…응. 거짓말.' },
                            { who: '지문', text: '(숨이 가쁘다)' },
                            { who: '그', text: '너 대피소 가자고 했을 때, 잘했다고 생각했어. 진짜로.' },
                            { who: '그', text: '살고 싶었던 거잖아. 나도 그랬어. 너랑.' },
                            { who: '나', text: '미안해. 내가 거기 가자고만 안 했으면.', ifHonestMin: 1 },
                            { who: '그', text: '그런 말 하지 마. 그거 하나만 하지 마.', ifHonestMin: 1 },
                            { who: '나', text: '차 안에 있지. 거기 그대로 있지.', ifHonestMax: 0 },
                            { who: '그', text: '너 보러 가야지. 약속했잖아.', ifHonestMax: 0 }
                        ]
                    },
                    {
                        title: '앞유리',
                        desc: '차 안에서 본 앞유리. 닦아 낸 자리가 다시 얼어붙음, 거울에 걸린 장갑 한 켤레',
                        mapFixed: '1.2km',
                        lines: [
                            { who: '나', text: '왜 멈췄어?' },
                            { who: '그', text: '잠깐만. 다리가… 조금만 앉았다 갈게.' },
                            { who: '나', text: '거기 있어. 움직이지 마. 내가 갈게.' },
                            { who: '생각', text: '문을 민다. 열리지 않는다. 눈이 문을 막고 있다.' },
                            { who: '생각', text: '다시. 다시. 열리지 않는다.' },
                            { who: '그', text: '괜찮아. 오지 마. 내가 갈 거야.' },
                            { who: '그', text: '지금 하늘 봐. 같은 눈 보고 있는 거지?' },
                            { who: '나', text: '응. 보여. 보여, 그러니까 말 계속해.' },
                            { who: '그', text: '응… 조금만 쉬고.' },
                            { who: '생각', text: '주머니 속 핫팩이 아직 따뜻하다. 너 주려고 산 건데.', ifItem: 'hotpack' },
                            { who: '생각', text: '조수석 위에 초콜릿. 너 주려고 산 건데.', ifItem: 'choco' }
                        ]
                    },
                    {
                        title: '통화',
                        desc: '빈 조수석 위, 통화가 이어지는 폰 하나',
                        showCallTimer: true,
                        lines: [
                            { who: '나', text: '듣고 있어?' },
                            { who: '나', text: '대답해 줘.' },
                            { who: '지문', text: '(바람 소리)' },
                            { who: '나', text: '조금만 더 말해 줘. 아무 말이나.' },
                            { who: '지문', text: '(바람 소리)' },
                            { who: '나', text: '거의 다 왔잖아.' },
                            { who: '지문', text: '(바람 소리)' },
                            { who: '나', text: '…나 여기 있어.' }
                        ]
                    },
                    {
                        title: '발자국',
                        desc: '눈밭의 발자국이 점점 얕아지다 눈에 덮여 사라짐',
                        mapFixed: '1.2km',
                        showCallTimer: true,
                        lines: []
                    }
                ],
                quote: ['그는 끝까지 나에게 오고 있었다.', '1.2킬로미터. 우리 사이에 남은 마지막 거리.']
            },

            4: {
                num: '④',
                name: '식탁의 불빛',
                tone: 'amber',
                cuts: [
                    {
                        title: '현관',
                        desc: '구두·슬리퍼·눈 묻은 부츠가 나란히',
                        lines: [
                            { who: '엄마', text: '왔어?' }
                        ]
                    },
                    {
                        title: '식탁',
                        desc: '김 오르는 김치찌개, 숟가락 세 개, 꺼진 TV',
                        lines: [
                            { who: '아빠', text: '밥 먹자.' }
                        ]
                    },
                    {
                        title: '밥그릇',
                        desc: '내 밥 위에만 하나 더 올려진 계란말이',
                        lines: [
                            { who: '엄마', text: '많이 먹어.' },
                            { who: '엄마', text: '아까 전화로 그런 말 하니까 엄마 놀랐잖아.', ifMomLove: true },
                            { who: '아빠', text: '귤은 뭐 하러 사 왔어. 집에 많은데.', ifItem: 'tangerine' },
                            { who: '지문', text: '(그래도 하나 까서 내 앞에 둔다)', ifItem: 'tangerine' }
                        ]
                    },
                    {
                        title: '식탁 모서리',
                        desc: '식탁 모서리에 놓인 폰, 옆에 밥그릇',
                        lines: [
                            { who: '📱 ♥', text: '우리 집도 불 켜 놨어' },
                            { who: '📱 ♥', text: '나 괜찮아' },
                            { who: '📱 ♥', text: '사랑해' },
                            { who: '📱 나', text: '나도' }
                        ]
                    },
                    {
                        title: '밖에서 본 집',
                        desc: '눈보라 속 집, 노란 창 하나(게임 마지막 길의 그 집)',
                        lines: []
                    }
                ],
                quote: ['가장 오래 나를 기다려 준 곳으로 갔다.']
            }
        },

        closing: '오늘 퇴근길엔, 보고 싶은 사람에게 연락 한 통 해 보세요.'
    };
})();
