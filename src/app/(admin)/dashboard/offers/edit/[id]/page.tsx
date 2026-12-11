import { InternalOfferForm } from '../../../../../../components/admin/InternalOfferForm';

export default async function EditInternalOfferPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InternalOfferForm encodedId={decodeURIComponent(id)} />;
}
