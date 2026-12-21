import { t } from '../v3/lang.ts'
import type { CardKind } from '../../sandbox/brain-v4.ts'

// card kinds as the user sees them (KIND_NAME in brain-v4.ts stays Chinese for the prompts)
export const KIND: Record<CardKind, string> = { event: t('What happened', '發生的事'), thought: t('Thought', '念頭'), feeling: t('Feeling', '感受'), other_view: t('Another view', '另一種看法'), next_step: t('Next step', '下一步') }
