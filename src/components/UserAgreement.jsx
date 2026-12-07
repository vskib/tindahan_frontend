import Modal from './Modal.jsx';

const terms = [
  {
    title: 'Authorized access',
    body: 'Use this workspace only if the store owner or operator has authorized you. Keep your sign-in details private and let the store administrator know if you believe someone else has accessed your account.',
  },
  {
    title: 'Store and transaction records',
    body: 'Check product details, prices, quantities, and payment information before completing a sale or changing stock. The store is responsible for reviewing its records and following applicable business requirements.',
  },
  {
    title: 'Responsible use',
    body: 'Use the POS for legitimate store operations. Do not attempt to access another account, bypass permissions, interfere with the service, or enter sensitive information that is not needed to run the store.',
  },
  {
    title: 'Availability and support',
    body: 'The service may be unavailable or change over time. Keep any business records you are required to retain, and contact your store administrator for account or access support.',
  },
];

export function AgreementCopy() {
  return (
    <div className="agreement-copy">
      <p className="agreement-draft-notice"><strong>Draft for review.</strong> This starter agreement is not legal advice and should be reviewed and customized by the store operator before being treated as final terms.</p>
      {terms.map((term) => (
        <section key={term.title}>
          <h3>{term.title}</h3>
          <p>{term.body}</p>
        </section>
      ))}
    </div>
  );
}

export function UserAgreementDialog({ onClose }) {
  return (
    <Modal title="User Agreement (Draft)" onClose={onClose} size="max-w-2xl">
      <AgreementCopy />
    </Modal>
  );
}
