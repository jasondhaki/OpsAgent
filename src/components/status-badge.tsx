import { Badge } from '@/components/ui/badge';
import { statusLabel } from '@/lib/labels';

const VARIANT: Record<string, 'held' | 'pass' | 'destructive' | 'outline'> = { needs_review: 'held', approved: 'pass', sent: 'pass', error: 'destructive' };

export const StatusBadge = ({ status }: { status: string }) => <Badge variant={VARIANT[status] ?? 'outline'}>{statusLabel(status)}</Badge>;
