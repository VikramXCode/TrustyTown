import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { mockServiceHistory, mockUsers } from '@/data/mockData';
import { Star, Download, Calendar } from 'lucide-react';

export const ServiceHistory = () => {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8">Service History</h1>

        <div className="space-y-4">
          {mockServiceHistory.map((history) => {
            const provider = mockUsers.find((u) => u.id === history.providerId);

            return (
              <Card key={history.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-xl">{history.serviceType}</CardTitle>
                      <p className="text-muted-foreground mt-1">{provider?.shopName}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Star className="h-5 w-5 fill-warning text-warning" />
                      <span className="font-semibold text-lg">{history.rating}</span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span>Completed: {new Date(history.completedDate).toLocaleDateString()}</span>
                    </div>

                    <div className="bg-muted p-3 rounded-lg">
                      <p className="text-sm font-semibold mb-1">Feedback:</p>
                      <p className="text-sm text-muted-foreground">{history.feedback}</p>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-lg font-semibold text-primary">₹{history.cost}</span>
                      {history.billUrl && (
                        <Button variant="outline" size="sm">
                          <Download className="h-4 w-4 mr-2" />
                          Download Bill
                        </Button>
                      )}
                    </div>

                    {history.warrantyInfo && (
                      <Badge variant="outline" className="text-success border-success">
                        {history.warrantyInfo}
                      </Badge>
                    )}

                    {history.nextServiceDate && (
                      <div className="bg-primary/10 border border-primary/20 p-3 rounded-lg">
                        <p className="text-sm">
                          <span className="font-semibold">Next Service Reminder:</span>{' '}
                          {new Date(history.nextServiceDate).toLocaleDateString()}
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {mockServiceHistory.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">No service history yet</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
