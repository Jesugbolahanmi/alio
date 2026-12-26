// Shared display policy. Settlement and resource availability are independent.
export function deliveryStatus(order){
 const payment=order.status||'SETTLED',fulfilment=order.fulfilment;
 if(payment==='FUNDED')return {label:'Converted · payment pending',ready:false,review:true};
 if(payment==='FUNDING_FAILED'||payment==='FUNDING_UNAVAILABLE')return {label:'Funding incomplete',ready:false,review:true};
 if(['FUNDING_SUBMITTED','SUBMITTED','PENDING'].includes(payment))return {label:'Confirming',ready:false,review:true};
 if(['RECOVERY_REQUIRED','REVIEW_REQUIRED'].includes(payment))return {label:'Needs review',ready:false,review:true};
 if(payment==='FAILED')return {label:'Failed',ready:false,review:false};
 if(payment!=='SETTLED')return {label:payment==='CANCELLED'?'Cancelled':payment==='EXPIRED'?'Expired':'Pending payment',ready:false,review:false};
 if(['ready','FULFILLED'].includes(fulfilment))return {label:'Ready',ready:true,review:false};
 if(['delivery_failed','review_required','FAILED'].includes(fulfilment))return {label:'Needs review',ready:false,review:true};
 return {label:'Processing delivery',ready:false,review:true};
}
