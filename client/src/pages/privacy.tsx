import { Link } from "wouter";

export default function Privacy() {
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation Header */}
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link 
            href="/"
            className="text-2xl font-bold text-primary hover:text-primary/80 transition-colors"
            data-testid="link-home"
          >
            Remindrr™
          </Link>
          <Link 
            href="/"
            className="text-sm text-gray-600 hover:text-gray-900 transition-colors"
            data-testid="link-back-home"
          >
            ← Back to Home
          </Link>
        </div>
      </nav>
      
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="bg-white rounded-lg shadow-sm border p-8">
          <h1 className="text-3xl font-bold text-primary mb-8">Privacy Policy</h1>
          
          <div className="prose prose-gray max-w-none space-y-6">
            <p className="text-sm text-gray-600 mb-6">
              Last updated: August 30, 2025
            </p>
            
            <p>
              This Privacy Policy describes how ClarityOps ("we", "us", "our") collects, uses, discloses, and protects your personal information when you use our services ("Services"), including our website, consultancy engagements, and digital tools.
            </p>

            <div className="space-y-6">
              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">What information we collect</h2>
                <p>We may collect your name, email, phone number, company details, and any information you provide in forms, communications, or during engagements.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">How we collect it</h2>
                <p>This information comes from contact forms, email exchanges, call notes, and any documents you share with us.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Why we collect it</h2>
                <p>We use this information to deliver consulting services, maintain relationships, send updates (with your permission), and optimize our offerings.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Data security</h2>
                <p>We apply appropriate technical and organizational security measures—like encryption and access controls—to protect your data.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Sharing with third parties</h2>
                <p>We don't share or sell your personal data unless required by law, or with third-party service providers who support our services (e.g., cloud hosting). They're contractually bound to protect your data.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Your rights</h2>
                <p>Depending on where you are, you may have rights to access, correct, or delete your data. Contact us to learn how to exercise these rights.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Cookies and tracking</h2>
                <p>If tracking technologies or cookies are used (e.g. on our website), we'll inform you and offer opt-out mechanisms.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Children's data</h2>
                <p>We don't knowingly collect data from minors under 13.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Data transfers</h2>
                <p>If data moves across borders (e.g. from the EU to the US), we ensure it's protected under valid legal mechanisms.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Retention</h2>
                <p>We retain personal data only as long as needed to fulfill service purposes or comply with legal obligations.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Contact</h2>
                <p>
                  Have questions? Reach us at:<br />
                  Attention: Remindrr™ a subsidiary of ClarityOps, LLC<br />
                  Email: <a href="mailto:admin@clarityops.co" className="text-primary hover:underline">admin@clarityops.co</a>
                </p>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}