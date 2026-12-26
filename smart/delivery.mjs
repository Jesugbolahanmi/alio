// Shared display policy. Settlement and resource availability are independent.
export function deliveryStatus(order){
 const payment=order.status||'SETTLED',fulfilment=order.fulfilment;
 if(['SUBMITTED','PENDING'].includes(payment))return {label:'Pending',ready:false,review:true};
 if(['RECOVERY_REQUIRED','REVIEW_REQUIRED','FAILED'].includes(payment))return {label:'Needs review',ready:false,review:true};
 if(payment!=='SETTLED')return {label:payment==='CANCELLED'?'Cancelled':payment==='EXPIRED'?'Expired':'Not paid',ready:false,review:false};
 if(['ready','FULFILLED'].includes(fulfilment))return {label:'Ready',ready:true,review:false};
 if(['delivery_failed','review_required','FAILED'].includes(fulfilment))return {label:'Needs review',ready:false,review:true};
 return {label:'Processing delivery',ready:false,review:true};
}
