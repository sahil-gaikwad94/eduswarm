/**
 * The twelve faces — hand-built SVG, one flat accent each, rough-ink filter.
 * Generated from the approved lab art; `base: 'face:<id>'` in AvatarSpec.
 */
import { useId, type CSSProperties, type ReactNode } from 'react';

export type FaceMeta = { id: string; label: string; blurb: string; tilt: number };

export const FACES: FaceMeta[] = [
  { id: 'rook', label: 'Rook', blurb: 'Furious spikes, heavy brows.', tilt: -3 },
  { id: 'moss', label: 'Moss', blurb: 'Wild spikes, big grin.', tilt: 6 },
  { id: 'poppy', label: 'Poppy', blurb: 'Grit teeth, zero chill.', tilt: 3 },
  { id: 'kit', label: 'Kit', blurb: 'Backward cap, side-eye.', tilt: -6 },
  { id: 'juno', label: 'Juno', blurb: 'Gold circlet, smug.', tilt: 5 },
  { id: 'pink', label: 'Pink', blurb: 'Pink cloud, soft menace.', tilt: 3 },
  { id: 'sage', label: 'Sage', blurb: 'Green streak, worried eyes.', tilt: -2 },
  { id: 'neo', label: 'Neo', blurb: 'Buzz cut, twin studs.', tilt: -5 },
  { id: 'ada', label: 'Ada', blurb: 'Specs and bun puffs.', tilt: 3 },
  { id: 'ilya', label: 'Ilya', blurb: 'Yellow spikes, green gem.', tilt: -3 },
  { id: 'rae', label: 'Rae', blurb: 'Centre part, long game.', tilt: 3 },
  { id: 'lou', label: 'Lou', blurb: 'Huge round eyes.', tilt: -4 }
];

const BODIES: Record<string, ReactNode> = {
  rook: (<><path d='M54 140L36 126L46 110L28 94L42 80L30 56L50 48L46 22L68 30L78 8L96 24L112 6L122 26L144 12L150 34L172 28L174 52L192 60L180 78L190 96L176 106L182 126L160 124L164 146L144 134L134 150L116 136C98 146 74 146 62 138Z' fill='#0A0A09'/>
<path d='M51 104C42 99 33 105 34 116C35 126 44 130 51 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M149 104C158 99 167 105 166 116C165 126 156 130 149 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M43 109C39 112 39 118 42 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M157 109C161 112 161 118 158 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M52 58C68 44 128 42 146 58C156 76 157 100 150 122C143 144 128 162 106 170C99 172 92 171 85 167C70 159 58 142 51 120C45 100 45 76 52 58Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M44 100C42 56 68 34 100 36C132 38 154 58 156 100L144 70L140 102L124 66C118 78 110 84 102 82C94 84 86 76 82 66C72 66 60 80 56 102L51 70Z' fill='#0A0A09'/>
<path d='M64 102L90 110L88 118L64 112Z' fill='#0A0A09'/>
<path d='M136 100L110 109L112 117L136 108Z' fill='#0A0A09'/>
<path d='M66 122L88 126L84 136C74 138 67 131 66 122Z' fill='#0A0A09'/><circle cx='75' cy='129' r='1.8' fill='#FBFAF6'/>
<path d='M134 120L112 125L116 135C126 137 133 130 134 120Z' fill='#0A0A09'/><circle cx='122' cy='128' r='1.8' fill='#FBFAF6'/>
<path d='M98 128L104 139L97 141' fill='none' stroke='#0A0A09' strokeWidth='3.5' strokeLinecap='round' strokeLinejoin='round'/>
<path d='M91 154C97 150 103 150 108 153' fill='none' stroke='#0A0A09' strokeWidth='4.5' strokeLinecap='round'/></>),
  moss: (<><path d='M54 140L36 126L46 110L28 94L42 80L30 56L50 48L46 22L68 30L78 8L96 24L112 6L122 26L144 12L150 34L172 28L174 52L192 60L180 78L190 96L176 106L182 126L160 124L164 146L144 134L134 150L116 136C98 146 74 146 62 138Z' fill='#0A0A09'/>
<path d='M51 104C42 99 33 105 34 116C35 126 44 130 51 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M149 104C158 99 167 105 166 116C165 126 156 130 149 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M43 109C39 112 39 118 42 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M157 109C161 112 161 118 158 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M52 58C68 44 128 42 146 58C156 76 157 100 150 122C143 144 128 162 106 170C99 172 92 171 85 167C70 159 58 142 51 120C45 100 45 76 52 58Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M44 100C42 56 68 34 100 36C132 38 154 58 156 100L144 70L140 102L124 66C118 78 110 84 102 82C94 84 86 76 82 66C72 66 60 80 56 102L51 70Z' fill='#0A0A09'/>
<path d='M62 104C71 96 85 95 93 101' fill='none' stroke='#0A0A09' strokeWidth='3.8' strokeLinecap='round'/>
<path d='M106 101C115 94 129 94 137 101' fill='none' stroke='#0A0A09' strokeWidth='3.8' strokeLinecap='round'/>
<ellipse cx='74' cy='122' rx='8' ry='13' transform='rotate(-6 74 122)' fill='#0A0A09'/><circle cx='78' cy='114' r='2.6' fill='#FBFAF6'/>
<ellipse cx='124' cy='120' rx='8.5' ry='14' transform='rotate(8 124 120)' fill='#0A0A09'/><circle cx='128' cy='112' r='2.8' fill='#FBFAF6'/>
<path d='M98 128L103 137L97 139' fill='none' stroke='#0A0A09' strokeWidth='3.4' strokeLinecap='round' strokeLinejoin='round'/>
<path d='M80 145C88 158 114 158 122 145C110 151 92 151 80 145Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4' strokeLinejoin='round'/>
<path d='M92 150L92 155M101 151L101 156M110 150L110 155' stroke='#0A0A09' strokeWidth='2.4' strokeLinecap='round'/>
<g fill='#0A0A09' opacity='.6'><circle cx='64' cy='138' r='1.3'/><circle cx='68' cy='145' r='1.2'/><circle cx='132' cy='138' r='1.3'/><circle cx='128' cy='145' r='1.2'/></g></>),
  poppy: (<><path d='M54 142L34 128L46 112L26 96L42 82L32 56L54 48L52 22L74 30L86 8L104 24L120 4L132 24L154 12L160 34L182 28L184 52L198 64L186 80L194 100L178 110L184 128L162 128L166 148L146 138L136 154L118 142C100 152 74 151 62 142Z' fill='#0A0A09'/>
<path d='M51 104C42 99 33 105 34 116C35 126 44 130 51 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M149 104C158 99 167 105 166 116C165 126 156 130 149 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M43 109C39 112 39 118 42 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M157 109C161 112 161 118 158 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M52 58C68 44 128 42 146 58C156 76 157 100 150 122C143 144 128 162 106 170C99 172 92 171 85 167C70 159 58 142 51 120C45 100 45 76 52 58Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M44 100C42 56 68 34 100 36C132 38 154 58 156 100L144 70L140 102L124 66C118 78 110 84 102 82C94 84 86 76 82 66C72 66 60 80 56 102L51 70Z' fill='#0A0A09'/>
<path d='M62 104C71 96 85 95 93 101' fill='none' stroke='#0A0A09' strokeWidth='3.8' strokeLinecap='round'/>
<path d='M106 101C115 94 129 94 137 101' fill='none' stroke='#0A0A09' strokeWidth='3.8' strokeLinecap='round'/>
<ellipse cx='74' cy='122' rx='8' ry='13' transform='rotate(-6 74 122)' fill='#0A0A09'/><circle cx='77' cy='114' r='2.6' fill='#FBFAF6'/>
<ellipse cx='124' cy='120' rx='8.5' ry='14' transform='rotate(8 124 120)' fill='#0A0A09'/><circle cx='128' cy='112' r='2.8' fill='#FBFAF6'/>
<path d='M98 128L103 137L97 139' fill='none' stroke='#0A0A09' strokeWidth='3.4' strokeLinecap='round' strokeLinejoin='round'/>
<g transform='rotate(-5 104 150)'><path d='M78 140L130 142L126 161C112 167 92 166 82 159Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.5' strokeLinejoin='round'/><path d='M82 151L126 152M94 141L93 164M107 142L107 166M119 142L120 164' stroke='#0A0A09' strokeWidth='2.6' strokeLinecap='round'/></g></>),
  kit: (<><path d='M52 140L34 124L46 108L28 90L44 76L34 52L56 46L54 22L76 30L88 10L106 26L122 8L132 28L154 16L158 38L178 34L176 58L192 68L180 84L188 104L172 112L178 130L156 128L158 148L140 136L130 150L112 138C94 148 70 147 60 138Z' fill='#0A0A09'/>
<path d='M88 56C90 28 110 14 130 17C150 20 162 36 156 58C136 46 108 46 88 56Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M130 17C146 20 156 32 156 48C146 42 136 42 129 45C126 34 126 24 130 17Z' fill='#E23B2E'/>
<path d='M94 34L110 31L111 39L95 42Z' fill='#0A0A09'/>
<path d='M51 104C42 99 33 105 34 116C35 126 44 130 51 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M149 104C158 99 167 105 166 116C165 126 156 130 149 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M43 109C39 112 39 118 42 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M157 109C161 112 161 118 158 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M52 58C68 44 128 42 146 58C156 76 157 100 150 122C143 144 128 162 106 170C99 172 92 171 85 167C70 159 58 142 51 120C45 100 45 76 52 58Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M46 100C44 56 68 34 100 36C130 38 152 58 154 100L142 68L138 102L122 64C114 74 106 80 99 78C92 80 86 72 82 64C72 64 60 78 56 102L52 68Z' fill='#0A0A09'/>
<path d='M62 106L88 102L89 110L64 114Z' fill='#0A0A09'/>
<path d='M102 103L126 106L125 114L103 111Z' fill='#0A0A09'/>
<path d='M64 120L86 123L82 133C72 135 65 129 64 120Z' fill='#0A0A09'/><circle cx='70' cy='125' r='1.8' fill='#FBFAF6'/>
<path d='M100 119L120 122L117 131C108 133 101 127 100 119Z' fill='#0A0A09'/><circle cx='106' cy='124' r='1.6' fill='#FBFAF6'/>
<path d='M92 126L97 136L90 138' fill='none' stroke='#0A0A09' strokeWidth='3.4' strokeLinecap='round' strokeLinejoin='round'/>
<path d='M76 152L94 151C97 150 99 148 99 146' fill='none' stroke='#0A0A09' strokeWidth='4.2' strokeLinecap='round' strokeLinejoin='round'/>
<path d='M120 132L130 139M118 141L128 147' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/></>),
  juno: (<><path d='M52 140L34 124L46 108L28 90L44 76L34 52L56 46L54 22L76 30L88 10L106 26L122 8L132 28L154 16L158 38L178 34L176 58L192 68L180 84L188 104L172 112L178 130L156 128L158 148L140 136L130 150L112 138C94 148 70 147 60 138Z' fill='#0A0A09'/>
<path d='M51 104C42 99 33 105 34 116C35 126 44 130 51 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M149 104C158 99 167 105 166 116C165 126 156 130 149 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M43 109C39 112 39 118 42 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M157 109C161 112 161 118 158 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M52 58C68 44 128 42 146 58C156 76 157 100 150 122C143 144 128 162 106 170C99 172 92 171 85 167C70 159 58 142 51 120C45 100 45 76 52 58Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M44 100C42 56 68 34 100 36C132 38 154 58 156 100L144 70L140 102L124 66C118 78 110 84 102 82C94 84 86 76 82 66C72 66 60 80 56 102L51 70Z' fill='#0A0A09'/>
<path d='M58 74C82 56 120 55 142 70' fill='none' stroke='#0A0A09' strokeWidth='13' strokeLinecap='round'/>
<path d='M58 74C82 56 120 55 142 70' fill='none' stroke='#D9A62E' strokeWidth='8' strokeLinecap='round'/>
<circle cx='58' cy='74' r='4.6' fill='#D9A62E' stroke='#0A0A09' strokeWidth='3'/>
<circle cx='142' cy='70' r='4.6' fill='#D9A62E' stroke='#0A0A09' strokeWidth='3'/>
<path d='M62 104C71 96 85 95 93 101' fill='none' stroke='#0A0A09' strokeWidth='3.8' strokeLinecap='round'/>
<path d='M104 106L128 99L127 107L105 113Z' fill='#0A0A09'/>
<path d='M64 120L86 123L82 133C72 135 65 129 64 120Z' fill='#0A0A09'/><circle cx='80' cy='125' r='1.8' fill='#FBFAF6'/>
<path d='M102 118L126 121L122 132C112 135 103 128 102 118Z' fill='#0A0A09'/><circle cx='119' cy='123' r='1.8' fill='#FBFAF6'/>
<path d='M100 126C103 134 107 140 110 143' fill='none' stroke='#0A0A09' strokeWidth='3.4' strokeLinecap='round' strokeLinejoin='round'/>
<circle cx='104' cy='138' r='1.7' fill='#0A0A09'/><circle cx='110' cy='138' r='1.7' fill='#0A0A09'/>
<path d='M92 154C99 158 107 157 112 153' fill='none' stroke='#0A0A09' strokeWidth='4.2' strokeLinecap='round'/></>),
  pink: (<><path d='M36 104C22 92 22 72 34 60C26 44 36 26 54 24C58 8 78 2 92 10C102 -2 122 -2 132 8C148 2 164 12 166 26C182 28 190 44 182 58C194 70 192 90 180 100C188 116 180 134 164 138C166 154 150 164 136 158C128 172 106 176 94 166C80 176 60 170 56 156C40 158 28 146 32 132C20 122 24 112 36 104Z' fill='#EF5FA2' stroke='#0A0A09' strokeWidth='6' strokeLinejoin='round'/>
<path d='M60 112C50 107 41 114 43 125C45 134 54 137 60 131' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M140 112C150 107 159 114 157 125C155 134 146 137 140 131' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M52 117C48 120 48 126 51 129' fill='none' stroke='#0A0A09' strokeWidth='2.6' strokeLinecap='round'/>
<path d='M148 117C152 120 152 126 149 129' fill='none' stroke='#0A0A09' strokeWidth='2.6' strokeLinecap='round'/>
<path d='M60 80C74 64 124 62 142 78C152 98 150 124 138 144C128 160 114 170 100 170C86 170 72 160 62 144C52 124 52 98 60 80Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M54 104C56 76 76 60 100 62C124 64 144 80 146 104C138 92 130 92 124 102C116 90 106 90 100 102C94 90 84 90 76 102C70 92 60 94 54 104Z' fill='#EF5FA2' stroke='#0A0A09' strokeWidth='5' strokeLinejoin='round'/>
<circle cx='149' cy='144' r='6' fill='none' stroke='#D9A62E' strokeWidth='3'/>
<path d='M64 110C71 105 82 105 88 109' fill='none' stroke='#0A0A09' strokeWidth='3.4' strokeLinecap='round'/>
<path d='M104 110C111 105 122 105 128 110' fill='none' stroke='#0A0A09' strokeWidth='3.4' strokeLinecap='round'/>
<path d='M66 122C73 116 85 117 89 124C85 132 72 132 66 122Z' fill='#0A0A09'/><circle cx='72' cy='125' r='1.7' fill='#FBFAF6'/>
<path d='M104 123C110 117 122 118 126 124C122 132 109 132 104 123Z' fill='#0A0A09'/><circle cx='110' cy='126' r='1.7' fill='#FBFAF6'/>
<path d='M64 120L59 115M68 118L64 112M128 121L133 116' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M99 132L104 141L98 143' fill='none' stroke='#0A0A09' strokeWidth='3.2' strokeLinecap='round' strokeLinejoin='round'/>
<path d='M93 155C99 159 106 158 111 155' fill='none' stroke='#0A0A09' strokeWidth='4' strokeLinecap='round'/></>),
  sage: (<><path d='M52 138L36 124L46 108L30 92L44 78L36 54L56 44L58 20L80 28L92 8L110 24L126 6L138 26L160 16L164 38L184 34L182 58L196 72L182 86L190 106L174 114L180 132L158 130L160 150L142 138L132 152L114 140C96 150 72 149 60 140Z' fill='#0A0A09'/>
<path d='M116 22C132 14 150 16 160 26C146 22 130 26 120 33C116 30 115 26 116 22Z' fill='#18A957'/>
<path d='M51 104C42 99 33 105 34 116C35 126 44 130 51 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M149 104C158 99 167 105 166 116C165 126 156 130 149 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M43 109C39 112 39 118 42 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M157 109C161 112 161 118 158 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M52 58C68 44 128 42 146 58C156 76 157 100 150 122C143 144 128 162 106 170C99 172 92 171 85 167C70 159 58 142 51 120C45 100 45 76 52 58Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M46 100C44 56 68 34 100 36C130 38 152 58 154 100L143 68L139 102L124 66C118 78 110 84 102 82C94 84 86 76 82 66C72 66 60 80 56 102L52 68Z' fill='#0A0A09'/>
<path d='M62 104C71 96 85 95 93 101' fill='none' stroke='#0A0A09' strokeWidth='3.6' strokeLinecap='round'/>
<path d='M104 102C112 95 125 95 132 101' fill='none' stroke='#0A0A09' strokeWidth='3.6' strokeLinecap='round'/>
<ellipse cx='72' cy='124' rx='6' ry='9' fill='#0A0A09'/><circle cx='69' cy='120' r='2' fill='#FBFAF6'/><path d='M62 121C73 110 91 109 100 119' fill='none' stroke='#0A0A09' strokeWidth='4.6' strokeLinecap='round'/><path d='M68 135C76 138 86 137 92 133' fill='none' stroke='#0A0A09' strokeWidth='2.6' strokeLinecap='round'/>
<ellipse cx='114' cy='123' rx='5' ry='8' fill='#0A0A09'/><circle cx='111' cy='120' r='1.8' fill='#FBFAF6'/><path d='M103 120C112 110 128 109 136 118' fill='none' stroke='#0A0A09' strokeWidth='4.2' strokeLinecap='round'/><path d='M109 133C116 136 124 135 129 132' fill='none' stroke='#0A0A09' strokeWidth='2.4' strokeLinecap='round'/>
<path d='M97 126C94 135 89 141 85 144C90 148 97 147 100 143' fill='none' stroke='#0A0A09' strokeWidth='3.4' strokeLinecap='round' strokeLinejoin='round'/>
<path d='M92 152L108 151' stroke='#0A0A09' strokeWidth='4' strokeLinecap='round'/></>),
  neo: (<><path d='M52 96L36 110L50 118L40 136L60 132C56 118 54 106 52 96Z' fill='#0A0A09'/>
<path d='M148 96L164 110L150 118L160 136L140 132C144 118 146 106 148 96Z' fill='#0A0A09'/>
<path d='M51 104C42 99 33 105 34 116C35 126 44 130 51 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M149 104C158 99 167 105 166 116C165 126 156 130 149 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M43 109C39 112 39 118 42 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M157 109C161 112 161 118 158 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<circle cx='36' cy='123' r='3.2' fill='#0A0A09'/><circle cx='35' cy='122' r='1' fill='#FBFAF6'/>
<circle cx='164' cy='123' r='3.2' fill='#0A0A09'/><circle cx='163' cy='122' r='1' fill='#FBFAF6'/>
<path d='M52 58C68 44 128 42 146 58C156 76 157 100 150 122C143 144 128 162 106 170C99 172 92 171 85 167C70 159 58 142 51 120C45 100 45 76 52 58Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M48 84C46 52 68 30 100 32C132 34 154 52 152 84L140 58L134 82L118 54C110 66 102 70 100 62C98 70 90 66 82 54L66 82L60 58Z' fill='#0A0A09'/>
<path d='M62 106L88 102L89 110L64 114Z' fill='#0A0A09'/>
<path d='M102 103L126 106L125 114L103 111Z' fill='#0A0A09'/>
<path d='M64 120L86 123L82 133C72 135 65 129 64 120Z' fill='#0A0A09'/><circle cx='70' cy='125' r='1.8' fill='#FBFAF6'/>
<path d='M100 119L120 122L117 131C108 133 101 127 100 119Z' fill='#0A0A09'/><circle cx='106' cy='124' r='1.6' fill='#FBFAF6'/>
<path d='M92 126L97 136L90 138' fill='none' stroke='#0A0A09' strokeWidth='3.4' strokeLinecap='round' strokeLinejoin='round'/>
<path d='M82 154L102 153' stroke='#0A0A09' strokeWidth='4.2' strokeLinecap='round'/>
<path d='M60 136L68 144M68 136L60 144' stroke='#0A0A09' strokeWidth='2.6' strokeLinecap='round'/></>),
  ada: (<><g fill='#0A0A09'><circle cx='52' cy='66' r='20'/><circle cx='72' cy='42' r='23'/><circle cx='100' cy='30' r='24'/><circle cx='128' cy='34' r='23'/><circle cx='148' cy='54' r='21'/><circle cx='156' cy='80' r='17'/><circle cx='42' cy='88' r='17'/></g>
<path d='M51 104C42 99 33 105 34 116C35 126 44 130 51 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M149 104C158 99 167 105 166 116C165 126 156 130 149 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M43 109C39 112 39 118 42 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M157 109C161 112 161 118 158 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M52 58C68 44 128 42 146 58C156 76 157 100 150 122C143 144 128 162 106 170C99 172 92 171 85 167C70 159 58 142 51 120C45 100 45 76 52 58Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M52 88C58 60 78 46 100 48C122 50 140 64 146 88C126 74 74 74 52 88Z' fill='#0A0A09'/>
<path d='M60 98C70 92 84 92 92 97' fill='none' stroke='#0A0A09' strokeWidth='3.6' strokeLinecap='round'/>
<path d='M106 96C116 91 130 92 138 98' fill='none' stroke='#0A0A09' strokeWidth='3.6' strokeLinecap='round'/>
<g fill='none' stroke='#0A0A09' strokeWidth='4.6'><circle cx='74' cy='122' r='17'/><circle cx='124' cy='120' r='17'/><path d='M91 120C96 117 101 117 106 119'/></g>
<circle cx='79' cy='124' r='4.4' fill='#0A0A09'/><circle cx='129' cy='122' r='4.4' fill='#0A0A09'/>
<circle cx='81' cy='122' r='1.5' fill='#FBFAF6'/><circle cx='131' cy='120' r='1.5' fill='#FBFAF6'/>
<path d='M98 132L103 142L97 144' fill='none' stroke='#0A0A09' strokeWidth='3.3' strokeLinecap='round' strokeLinejoin='round'/>
<path d='M92 155C99 159 107 158 112 154' fill='none' stroke='#0A0A09' strokeWidth='4' strokeLinecap='round'/>
<g fill='#0A0A09' opacity='.6'><circle cx='66' cy='141' r='1.3'/><circle cx='134' cy='139' r='1.3'/></g></>),
  ilya: (<><path d='M46 130C30 120 25 97 35 81C22 70 24 49 40 41C38 23 54 10 70 16C77 3 95 1 105 12C117 2 135 8 140 23C157 17 172 30 170 46L189 56L175 70C188 81 190 99 179 109L187 130L164 128L167 150L145 137L136 155L122 138C106 149 81 149 64 143C55 140 50 134 46 130Z' fill='#F2C230' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M51 104C42 99 33 105 34 116C35 126 44 130 51 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M149 104C158 99 167 105 166 116C165 126 156 130 149 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.4'/>
<path d='M43 109C39 112 39 118 42 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<path d='M157 109C161 112 161 118 158 121' fill='none' stroke='#0A0A09' strokeWidth='2.8' strokeLinecap='round'/>
<circle cx='164' cy='124' r='3.2' fill='#0A0A09'/>
<path d='M52 58C68 44 128 42 146 58C156 76 157 100 150 122C143 144 128 162 106 170C99 172 92 171 85 167C70 159 58 142 51 120C45 100 45 76 52 58Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M44 100C42 56 68 34 100 36C132 38 154 58 156 100L144 70L140 102L124 66C118 78 110 84 102 82C94 84 86 76 82 66C72 66 60 80 56 102L51 70Z' fill='#F2C230' stroke='#0A0A09' strokeWidth='5' strokeLinejoin='round'/>
<path d='M62 86C80 78 108 78 126 84' fill='none' stroke='#0A0A09' strokeWidth='3' strokeLinecap='round'/>
<path d='M94 78L103 88L94 100L85 88Z' fill='#18A957' stroke='#0A0A09' strokeWidth='3.4' strokeLinejoin='round'/>
<path d='M62 106L86 112L84 120L63 114Z' fill='#0A0A09'/>
<path d='M104 111L128 104L127 112L105 118Z' fill='#0A0A09'/>
<path d='M66 122L86 125L82 134C73 136 67 130 66 122Z' fill='#0A0A09'/><circle cx='72' cy='127' r='1.7' fill='#FBFAF6'/>
<path d='M102 121L122 124L118 133C109 135 102 129 102 121Z' fill='#0A0A09'/><circle cx='108' cy='126' r='1.6' fill='#FBFAF6'/>
<path d='M97 128L102 138L96 140' fill='none' stroke='#0A0A09' strokeWidth='3.4' strokeLinecap='round' strokeLinejoin='round'/>
<path d='M84 154L110 153' stroke='#0A0A09' strokeWidth='4.4' strokeLinecap='round'/>
<path d='M92 151L92 156M102 151L102 156' stroke='#0A0A09' strokeWidth='2.2' strokeLinecap='round'/></>),
  rae: (<><path d='M100 18C64 18 40 44 38 84L36 186L49 170L62 186L60 116C60 92 68 74 84 66L100 80L116 66C132 74 140 92 140 116L138 186L151 170L164 186L162 84C160 44 136 18 100 18Z' fill='#0A0A09'/>
<path d='M52 58C68 44 128 42 146 58C156 76 157 100 150 122C143 144 128 162 106 170C99 172 92 171 85 167C70 159 58 142 51 120C45 100 45 76 52 58Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M56 96C58 64 76 46 100 48C124 50 142 66 144 96L128 68L120 96L106 66C102 76 98 76 94 66L80 96L72 68Z' fill='#0A0A09'/>
<circle cx='141' cy='140' r='5.5' fill='none' stroke='#D9A62E' strokeWidth='3'/>
<path d='M62 104C71 97 85 96 93 102' fill='none' stroke='#0A0A09' strokeWidth='3.8' strokeLinecap='round'/>
<path d='M105 101C114 94 128 94 136 101' fill='none' stroke='#0A0A09' strokeWidth='3.8' strokeLinecap='round'/>
<path d='M66 120C73 114 85 115 89 122C87 131 76 134 69 130C65 127 64 124 66 120Z' fill='#0A0A09'/><circle cx='82' cy='122' r='2' fill='#FBFAF6'/>
<path d='M104 119C112 112 127 113 133 120C133 130 124 136 114 135C106 134 102 127 104 119Z' fill='#0A0A09'/><circle cx='126' cy='121' r='2.2' fill='#FBFAF6'/>
<path d='M101 128C105 137 110 143 114 146C109 151 102 150 98 146' fill='none' stroke='#0A0A09' strokeWidth='3.4' strokeLinecap='round' strokeLinejoin='round'/>
<path d='M94 156C101 160 110 159 115 155' fill='none' stroke='#0A0A09' strokeWidth='4.2' strokeLinecap='round'/></>),
  lou: (<><path d='M54 142L34 128L46 112L26 96L42 82L32 56L54 48L52 22L74 30L86 8L104 24L120 4L132 24L154 12L160 34L182 28L184 52L198 64L186 80L194 100L178 110L184 128L162 128L166 148L146 138L136 154L118 142C100 152 74 151 62 142Z' fill='#0A0A09'/>
<path d='M51 106C43 101 35 106 36 116C37 125 45 129 51 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.2'/>
<path d='M149 106C157 101 165 106 164 116C163 125 155 129 149 124' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.2'/>
<path d='M43 111C40 114 40 119 42 122' fill='none' stroke='#0A0A09' strokeWidth='2.6' strokeLinecap='round'/>
<path d='M157 111C160 114 160 119 158 122' fill='none' stroke='#0A0A09' strokeWidth='2.6' strokeLinecap='round'/>
<path d='M52 58C68 44 128 42 146 58C156 76 157 100 150 122C143 144 128 162 106 170C99 172 92 171 85 167C70 159 58 142 51 120C45 100 45 76 52 58Z' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='5.5' strokeLinejoin='round'/>
<path d='M46 104C44 58 68 36 100 38C130 40 152 60 154 104L142 70L137 106L122 68C116 82 108 90 100 88C92 90 85 82 81 68C71 68 59 82 55 106L51 72Z' fill='#0A0A09'/>
<circle cx='74' cy='128' r='13' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.5'/>
<circle cx='122' cy='126' r='11.5' fill='#FBFAF6' stroke='#0A0A09' strokeWidth='4.5'/>
<ellipse cx='68' cy='122' rx='6.5' ry='9' fill='#0A0A09'/><circle cx='65' cy='118' r='2.2' fill='#FBFAF6'/>
<ellipse cx='116' cy='120' rx='5.5' ry='8' fill='#0A0A09'/><circle cx='113' cy='117' r='2' fill='#FBFAF6'/>
<path d='M99 134L104 143L98 145' fill='none' stroke='#0A0A09' strokeWidth='3.2' strokeLinecap='round' strokeLinejoin='round'/>
<path d='M93 156C98 152 104 152 108 155' fill='none' stroke='#0A0A09' strokeWidth='4' strokeLinecap='round'/></>)
};

export function faceById(id?: string): FaceMeta | undefined {
  return FACES.find((f) => f.id === id);
}

export function FaceArt({ id, className, style, crop = false }: {
  id: string; className?: string; style?: CSSProperties; crop?: boolean;
}) {
  const fid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const meta = faceById(id);
  if (!meta) return null;
  return (
    <svg
      className={className}
      style={style}
      viewBox={crop ? '22 -2 154 188' : '6 -4 188 188'}
      preserveAspectRatio={crop ? 'xMidYMid slice' : 'xMidYMid meet'}
      role="img"
      aria-label={meta.label}
    >
      <defs>
        <filter id={`fr-${fid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <g filter={`url(#fr-${fid})`} transform={`rotate(${meta.tilt} 100 105)`}>{BODIES[meta.id]}</g>
    </svg>
  );
}

/** The egg — default mark, also the "keep the egg" choice in the picker. */
export function EggArt({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 200 200" role="img" aria-label="Egg">
      <path d="M100 14C138 16 176 50 179 94C182 140 143 173 100 175C57 177 22 142 21 96C20 50 62 12 100 14Z" fill="#0A0A09" />
      <ellipse cx="78" cy="88" rx="8" ry="15" fill="#FBFAF6" />
      <ellipse cx="122" cy="88" rx="8" ry="15" fill="#FBFAF6" />
    </svg>
  );
}
