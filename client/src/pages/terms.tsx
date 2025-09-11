import { Link } from "wouter";

export default function Terms() {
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
          <h1 className="text-3xl font-bold text-primary mb-8">Terms of Service</h1>
          
          <div className="prose prose-gray max-w-none space-y-6">
            <p className="text-sm text-gray-600 mb-6">
              Effective date: August 30, 2025
            </p>
            
            <p>
              These Terms of Service ("Terms") govern your use of services provided by ClarityOps, LLC ("we," "us," "our"). Using our services means you agree to these Terms.
            </p>

            <div className="space-y-6">
              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Scope</h2>
                <p>Services include consulting, digital tools, and any content or materials we provide, either through our website or direct engagement.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">User eligibility</h2>
                <p>You affirm you're legally allowed to use our services and have full authority to enter this agreement on behalf of your organization.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Acceptable use</h2>
                <p>You may not misuse our services (e.g., for unlawful, harmful, or unethical purposes). Please don't spam, harass, infringe intellectual property, or misrepresent.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Termination</h2>
                <p>We may suspend or terminate services if you breach these Terms. You may also terminate your agreement by contacting us, subject to incurred obligations.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Intellectual property</h2>
                <p>We retain ownership of everything we create (methods, materials, deliverables), unless otherwise agreed in writing. You get a license to use deliverables only for your internal business operations.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Payments</h2>
                <p>Consulting fees, if any, will be specified in our engagement agreement. Late payments may attract interest or service suspension.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Limitation of liability</h2>
                <p>To the extent permitted by law, our liability is limited to the fees you've paid us over the past 12 months. We're not liable for indirect or consequential damages (you know, the "sky is falling" scenario).</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Privacy policy</h2>
                <p>Our Privacy Policy explains how we handle your data. It's part of these Terms and <a href="/privacy" className="text-primary hover:underline">linked here</a>.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">External links</h2>
                <p>We're not responsible for content or actions of third-party sites linked from our materials.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Modifications to Terms</h2>
                <p>We might update these Terms (for instance, to reflect legal changes). The "Last updated" date will reflect changes. Continuing to use our services implies your acceptance of new terms.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Governing law and disputes</h2>
                <p>These Terms are governed under California, USA law. Disputes go through informal resolution first. If that fails, we may go to arbitration or court, depending on what's lawful and practical.</p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">Contact</h2>
                <p>
                  Questions? Reach out anytime:<br />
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