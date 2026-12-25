// import { useState } from 'react';
// import { api } from './api.js';

// const empty = { name: '', email: '', phone: '', message: '', team: 'sales' };

// export default function EnquiryForm() {
//   const [form, setForm] = useState(empty);
//   const [submissionId, setSubmissionId] = useState(() => crypto.randomUUID());
//   const [status, setStatus] = useState('');

//   const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

//   async function submit(e) {
//     e.preventDefault();
//     setStatus('Sending...');
//     try {
//       await api('/leads', { method: 'POST', body: { ...form, submission_id: submissionId } });
//       setStatus('Thanks! We will be in touch.');
//       setForm(empty);
//       setSubmissionId(crypto.randomUUID());
//     } catch (err) {
//       setStatus(err.message);
//     }
//   }

//   return (
//     <section>
//       <h1>Contact us</h1>
//       <p className="muted">This is the form embedded on client websites.</p>
//       <form className="enquiry" onSubmit={submit}>
//         <input placeholder="Name" value={form.name} onChange={update('name')} />
//         <input placeholder="Email" value={form.email} onChange={update('email')} />
//         <input placeholder="Phone (optional)" value={form.phone} onChange={update('phone')} />
//         <select value={form.team} onChange={update('team')}>
//           <option value="sales">New project</option>
//           <option value="accounts">Billing question</option>
//         </select>
//         <textarea placeholder="How can we help?" value={form.message} onChange={update('message')} />
//         <button type="submit">Send</button>
//       </form>
//       {status && <p>{status}</p>}
//     </section>
//   );
// }



import { useState } from 'react';
import { api } from './api.js';

const empty = { name: '', email: '', phone: '', message: '', team: 'sales' };

export default function EnquiryForm() {
  const [form, setForm] = useState(empty);
  const [submissionId, setSubmissionId] = useState(() => crypto.randomUUID());
  const [status, setStatus] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();

    if (isSubmitting) return;

    setIsSubmitting(true);
    setStatus('Sending...');

    try {
      await api('/leads', {
        method: 'POST',
        body: { ...form, submission_id: submissionId }
      });

      setStatus('Thanks! We will be in touch.');
      setForm(empty);
      setSubmissionId(crypto.randomUUID());
    } catch (err) {
      setStatus(err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    &lt;section&gt;
      &lt;h1&gt;Contact us&lt;/h1&gt;
      &lt;p className="muted"&gt;This is the form embedded on client websites.&lt;/p&gt;
      &lt;form className="enquiry" onSubmit={submit}&gt;
        &lt;input placeholder="Name" value={form.name} onChange={update('name')} /&gt;
        &lt;input placeholder="Email" value={form.email} onChange={update('email')} /&gt;
        &lt;input placeholder="Phone (optional)" value={form.phone} onChange={update('phone')} /&gt;
        &lt;select value={form.team} onChange={update('team')}&gt;
          &lt;option value="sales"&gt;New project&lt;/option&gt;
          &lt;option value="accounts"&gt;Billing question&lt;/option&gt;
        &lt;/select&gt;
        &lt;textarea placeholder="How can we help?" value={form.message} onChange={update('message')} /&gt;
        &lt;button type="submit" disabled={isSubmitting}&gt;
          {isSubmitting ? 'Sending...' : 'Send'}
        &lt;/button&gt;
      &lt;/form&gt;
      {status && &lt;p&gt;{status}&lt;/p&gt;}
    &lt;/section&gt;
  );
}