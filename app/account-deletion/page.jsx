import React from "react";
import PublicHeader from "@/app/_components/nav/PublicHeader";
import Footer from "@/app/_components/Footer";

export const metadata = {
  title: "Delete Your Account | GetOnePlot",
  description: "Instructions for deleting a GetOnePlot account.",
};

export default function AccountDeletionPage() {
  return (
    <div className="flex min-h-screen w-full flex-col">
      <PublicHeader />
      <main className="flex-grow bg-gray-50/30 px-6 pb-16 pt-24 md:pt-32">
        <article className="mx-auto max-w-3xl rounded-xl border border-gray-100 bg-white p-8 shadow-sm md:p-12">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-primary">
            GetOnePlot account support
          </p>
          <h1 className="mb-5 text-4xl font-extrabold tracking-tight text-slate-900">
            Delete your account
          </h1>
          <p className="mb-8 text-lg leading-relaxed text-slate-600">
            Signed-in users can permanently delete their account from the mobile app or website.
          </p>

          <div className="space-y-6 text-slate-700">
            <section>
              <h2 className="mb-2 text-xl font-bold text-slate-900">From the app</h2>
              <p>
                Open <strong>Profile → Manage Account → Delete Account</strong>, then follow the
                confirmation steps.
              </p>
            </section>

            <section>
              <h2 className="mb-2 text-xl font-bold text-slate-900">If you cannot sign in</h2>
              <p>
                Email{" "}
                <a className="font-semibold text-primary underline" href="mailto:support@getoneplot.com">
                  support@getoneplot.com
                </a>{" "}
                from the email address linked to your account and request account deletion.
              </p>
            </section>

            <section className="rounded-lg border border-amber-200 bg-amber-50 p-5">
              <h2 className="mb-2 text-xl font-bold text-amber-950">Data retained by law</h2>
              <p className="text-amber-900">
                Account and personal data are deleted where applicable. Transaction, ownership,
                and land-title records that must be retained for legal, accounting, or land
                registration requirements may be preserved.
              </p>
            </section>
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
