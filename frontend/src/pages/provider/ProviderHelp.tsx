import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { HelpCircle, MessageCircle, Mail, Phone } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

export const ProviderHelp = () => {
  const [message, setMessage] = useState('');
  const [subject, setSubject] = useState('');

  const handleSubmit = () => {
    if (!subject || !message) {
      toast.error('Please fill in all fields');
      return;
    }
    toast.success('Support request submitted successfully');
    setSubject('');
    setMessage('');
  };

  const faqs = [
    {
      question: 'How do I accept a booking request?',
      answer: 'Go to your Dashboard or Bookings page, find the pending request, and click "Confirm" button. You can also decline if you\'re not available.'
    },
    {
      question: 'How do I mark a job as completed?',
      answer: 'Once you start working on a job (mark as "Working"), complete your service, then click "Mark as Completed" button. The customer will receive a notification.'
    },
    {
      question: 'How do referral earnings work?',
      answer: 'When you refer another provider and they complete their first 5 jobs, you earn referral points. Check the Earnings page for details.'
    },
    {
      question: 'How do I update my service category?',
      answer: 'Go to Profile & Settings, click "Edit Profile", and update your service category from the dropdown menu.'
    },
    {
      question: 'What if I need to cancel a confirmed booking?',
      answer: 'Contact the customer directly through the phone number provided. Then update the booking status. Frequent cancellations may affect your rating.'
    },
    {
      question: 'How is my rating calculated?',
      answer: 'Your rating is the average of all customer ratings you receive after completing jobs. Maintain high quality service to improve your rating.'
    },
    {
      question: 'Can I change my availability status?',
      answer: 'Yes, you can toggle your "Available/Busy" status from your dashboard (feature coming soon).'
    },
    {
      question: 'How do I get paid?',
      answer: 'Payments are collected at the time of service completion. Your earnings are tracked in the Earnings section, and you can export reports for your records.'
    }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Help & Support</h1>
        <p className="text-muted-foreground">Find answers and get support</p>
      </div>

      {/* Quick Contact */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="flex flex-col items-center justify-center p-6 text-center">
            <Phone className="h-8 w-8 text-primary mb-3" />
            <h3 className="font-semibold mb-1">Call Us</h3>
            <p className="text-sm text-muted-foreground">+91 1800-XXX-XXXX</p>
            <Button variant="link" className="mt-2">Call Now</Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col items-center justify-center p-6 text-center">
            <Mail className="h-8 w-8 text-primary mb-3" />
            <h3 className="font-semibold mb-1">Email Support</h3>
            <p className="text-sm text-muted-foreground">support@trustytown.site</p>
            <Button variant="link" className="mt-2">Send Email</Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col items-center justify-center p-6 text-center">
            <MessageCircle className="h-8 w-8 text-primary mb-3" />
            <h3 className="font-semibold mb-1">Live Chat</h3>
            <p className="text-sm text-muted-foreground">Chat with our team</p>
            <Button variant="link" className="mt-2">Start Chat</Button>
          </CardContent>
        </Card>
      </div>

      {/* FAQs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5" />
            Frequently Asked Questions
          </CardTitle>
          <CardDescription>Find quick answers to common questions</CardDescription>
        </CardHeader>
        <CardContent>
          <Accordion type="single" collapsible className="w-full">
            {faqs.map((faq, index) => (
              <AccordionItem key={index} value={`item-${index}`}>
                <AccordionTrigger className="text-left">{faq.question}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>

      {/* Contact Form */}
      <Card>
        <CardHeader>
          <CardTitle>Submit a Support Request</CardTitle>
          <CardDescription>Can't find what you're looking for? Send us a message</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="subject">Subject</Label>
            <Input
              id="subject"
              placeholder="Brief description of your issue"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="message">Message</Label>
            <Textarea
              id="message"
              placeholder="Describe your issue in detail..."
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          <Button onClick={handleSubmit} className="w-full">
            Submit Request
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};
